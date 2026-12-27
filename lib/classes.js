// Classes de caça: cada uma tem o seu ranking e o seu pódio na competição do mês. A divisão segue o peso do bicho adulto
// (conferido nos abates reais do save): grandes passam de 150 kg, médios vão de 20 a 150 kg, pequenos ficam abaixo de 20 kg.
import base from "../public/base/base.json" with { type: "json" };

export const CLASSES = ["grandes", "medios", "pequenos", "aves"];
const GRANDES = ["Bison", "Elk", "Moose", "Bear", "Antelope", "Deer.MountainMule", "Deer.DesertMule", "Deer.Red"];
const PEQUENOS = ["Rabbit", "Hare", "PrairieDog", "Fox", "Marten", "RaccoonDog", "Canine.Coyote", "Feline.Bobcat", "Feline.Lynx"];

export function classeDe(tag) {
  const t = String(tag).replace("Animals.Types.", ""), e = l => l.some(p => t === p || t.startsWith(p + "."));
  return e(["Bird"]) ? "aves" : e(PEQUENOS) ? "pequenos" : e(GRANDES) ? "grandes" : "medios";
}
export const CLASSE = Object.fromEntries(Object.keys(base.especies).map(t => [t, classeDe(t)]));
/** as duas colunas de unnest($n::text[], $m::text[]) no banco */
export const PARES = [Object.keys(CLASSE), Object.values(CLASSE)];
