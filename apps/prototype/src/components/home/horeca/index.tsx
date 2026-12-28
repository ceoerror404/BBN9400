import Link from "next/link";
import { ImageSlot } from "@/components/ui/image-slot";
import { routes } from "@/lib/routes";
import { SITE } from "@/lib/site/config";
import { STREEK } from "@/lib/site/teksten";
import { Gordijn } from "./concept-a-gordijn";
import "./concept-a-gordijn.css";

const CDN = "https://cdn.shopify.com/s/files/1/1072/8662/6636/files";
/** ADO · Cordon FR (1578×2048): gedekte tafels tussen gordijnen. */
const ZAAL = `${CDN}/gordijnstof-cordon-fr-ado-9212929552.jpg?v=1790776943`;

/**
 * De homepagesectie horeca, zorg en kantoor: een brandvertragend gordijn hangt voor een
 * eetzaal en schuift open zodra de sectie in beeld komt. De tekst staat op de stof en is er altijd.
 */
export function HorecaSectie() {
  return (
    <section aria-labelledby="horeca-zorg-kantoor" className="shell mt-10 lg:mt-16">
      <div className="ga">
        <div className="ga-raam on-dark">
          <ImageSlot
            src={ZAAL}
            alt="Eetzaal met ronde rode tafels, houten stoelen en lange gordijnen"
            sizes="(min-width: 768px) 66vw, 110vw"
            className="ga-zaal"
            imgClassName="ga-zaal-foto"
          />
          <Gordijn />

          <div className="ga-tekst" data-gordijn-tekst>
            <h2 id="horeca-zorg-kantoor" className="font-display">
              Voor uw restaurant, hotel, woonzorgcentrum of kantoor
            </h2>
            <p>
              Gordijnen op maat uit ons eigen atelier, ook in{" "}
              <Link href="/catalogus/gordijnen-en-stoffen/brandvrij" className="ga-link">
                brandvertragende stof
              </Link>
              . Voor de vloer vasttapijt of{" "}
              <Link href="/catalogus/vloerbekleding?type=tapijttegel" className="ga-link">
                tapijttegels
              </Link>
              . We komen gratis opmeten {STREEK}, daarna krijgt u een offerte.
            </p>
            <div className="ga-knoppen">
              <Link href={`${routes.service("projectinrichting")}#aanvraag`} className="btn ga-knop" data-gordijn-knop>
                Offerte aanvragen
              </Link>
              <a href={SITE.phone.href} className="ga-bel">
                Bel {SITE.phone.display}
              </a>
            </div>
          </div>
        </div>

        <p className="ga-bijschrift">
          Gordijn:{" "}
          <Link href={routes.product("gordijnstof-sunset-dimout-fr-ado")} className="ga-link">
            Sunset Dimout FR
          </Link>
          , kleur 667. In de zaal:{" "}
          <Link href={routes.product("gordijnstof-cordon-fr-ado")} className="ga-link">
            Cordon FR
          </Link>
          . Beide van ADO.
        </p>
      </div>
    </section>
  );
}
