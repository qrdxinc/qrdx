import { backwaters } from "./backwaters";
import { balloons } from "./balloons";
import { banyan } from "./banyan";
import { beach } from "./beach";
import { bengaluru } from "./bengaluru";
import { biryani } from "./biryani";
import { bonsai } from "./bonsai";
import { burger } from "./burger";
import { cactus } from "./cactus";
import { cake } from "./cake";
import { carousel } from "./carousel";
import { castle } from "./castle";
import { chai } from "./chai";
import { delhi } from "./delhi";
import { diwali } from "./diwali";
import { dosa } from "./dosa";
import { eid } from "./eid";
import { flowers } from "./flowers";
import { goa } from "./goa";
import { gujarat } from "./gujarat";
import { halloween } from "./halloween";
import { himachal } from "./himachal";
import { holi } from "./holi";
import { hotAirBalloons } from "./hot-air-balloons";
import { jaipur } from "./jaipur";
import { kashmir } from "./kashmir";
import { lighthouse } from "./lighthouse";
import { london } from "./london";
import { lotus } from "./lotus";
import { lunar } from "./lunar";
import { monsoon } from "./monsoon";
import { mumbai } from "./mumbai";
import { newYork } from "./new-york";
import { onam } from "./onam";
import { paris } from "./paris";
import { pizza } from "./pizza";
import { pongal } from "./pongal";
import { punjab } from "./punjab";
import { rajasthan } from "./rajasthan";
import { ramen } from "./ramen";
import { rocket } from "./rocket";
import { samosa } from "./samosa";
import { seasons } from "./seasons";
import { sikkimTea } from "./sikkim-tea";
import { sunflower } from "./sunflower";
import { sweets } from "./sweets";
import { tamilNadu } from "./tamil-nadu";
import { tokyo } from "./tokyo";
import { treasureIsland } from "./treasure-island";
import type { SceneDefinition } from "./types";
import { village } from "./village";
import { wedding } from "./wedding";
import { westBengal } from "./west-bengal";

export const SCENES = {
  seasons,
  flowers,
  village,
  cake,
  lighthouse,
  samosa,
  pizza,
  diwali,
  bengaluru,
  backwaters,
  bonsai,
  biryani,
  dosa,
  chai,
  burger,
  ramen,
  sweets,
  holi,
  eid,
  pongal,
  onam,
  lunar,
  halloween,
  wedding,
  balloons,
  monsoon,
  beach,
  sunflower,
  lotus,
  cactus,
  banyan,
  rajasthan,
  kashmir,
  goa,
  gujarat,
  "tamil-nadu": tamilNadu,
  punjab,
  "sikkim-tea": sikkimTea,
  himachal,
  delhi,
  "west-bengal": westBengal,
  mumbai,
  jaipur,
  paris,
  "new-york": newYork,
  tokyo,
  london,
  carousel,
  "hot-air-balloons": hotAirBalloons,
  castle,
  rocket,
  "treasure-island": treasureIsland,
} satisfies Record<string, SceneDefinition>;

export type SceneId = keyof typeof SCENES;
