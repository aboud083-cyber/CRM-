import { expect, test } from "vitest";
import { demo } from "./model";
import { seconds, duration, groupTasks, span } from "./planning";
const r = demo()[0].rows[1];
test("Bornes inclusives, changement de mois et échéance seule", () => {
  const first = "2028-02-28";
  expect(
    span({ ...r, start: "2028-02-01", due: "2028-03-01" }, first, 7),
  ).toEqual({ left: 0, width: 3 });
  expect(span({ ...r, start: undefined, due: "2028-03-05" }, first, 7)).toEqual(
    { left: 6, width: 1 },
  );
  expect(
    span({ ...r, start: "2028-03-06", due: undefined }, first, 7),
  ).toBeNull();
  expect(span({ ...r, start: undefined, due: undefined }, first, 7)).toBeNull();
});
test("Temps cumulé hors archives et commentaires", () => {
  const task = demo()[0].rows[2];
  const h = { type: "Temps", seconds: 3601, date: "", text: "" };
  expect(
    duration(
      seconds({
        ...task,
        history: [h, h, { ...h, type: "Commentaire" }, { ...h, seconds: -50 }],
      }),
    ),
  ).toBe("02:00:02");
  expect(groupTasks([task, { ...task, archived: true }, r]).get(r.id)).toEqual([
    task,
  ]);
});
