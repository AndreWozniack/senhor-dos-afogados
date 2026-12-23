// Regras dos capítulos 2 e 3. Funções independentes da API do Foundry.
export const DIRECTIONS = ["Norte", "Nordeste", "Sudeste", "Sul", "Sudoeste", "Noroeste"];
export const DANGER = { insegura: 3, arriscada: 2, mortal: 1 };
export const MORALE = [0, 4, 6, 8];

export function autonomy(ship) {
  return ship.living > 0 ? Math.floor(ship.provisions / ship.living) : null;
}

export function effectivePace(ship) {
  if (ship.hull <= 0 || ship.operational < Math.ceil(ship.crewMin / 2) || ship.anchored) return 0;
  const rowing = ship.propulsion === "remo";
  if (!rowing && ship.condition === "Calmaria") return 0;

  let pace = rowing ? ship.rowPace : ship.sailPace + ship.sailBonus;
  if (!rowing && ship.heading && ship.wind) {
    const difference = (DIRECTIONS.indexOf(ship.heading) - DIRECTIONS.indexOf(ship.wind) + 6) % 6;
    if (difference === 0) pace += 2;
    if (difference === 3 && !ship.latinSail) pace -= 2;
  }
  if (ship.damaged) pace /= 2;
  if (ship.operational < ship.crewMin) pace /= 2;
  return Math.max(0, Math.floor(pace));
}

export function advanceDay(ship, encounterRoll, distance = effectivePace(ship)) {
  if (!ship.incursion) throw new Error("Inicie uma incursão antes de avançar o dia.");
  const maxPace = effectivePace(ship);
  if (!Number.isInteger(distance) || distance < 0 || distance > maxPace) throw new Error("Distância inválida para o Ritmo efetivo.");
  const pace = distance;
  const shortage = ship.provisions < ship.living;
  const consumed = Math.min(ship.provisions, ship.living);
  const counter = ship.encounterCounter + 1;
  const checked = !ship.safeHaven && counter >= DANGER[ship.danger];
  if (checked && (!Number.isInteger(encounterRoll) || encounterRoll < 1 || encounterRoll > 12)) {
    throw new Error("A verificação de encontros exige uma rolagem de 1d12.");
  }
  const morale = shortage && ship.sailors > 0 ? MORALE[Math.max(0, MORALE.indexOf(ship.morale) - 1)] : ship.morale;
  const encounter = checked && encounterRoll <= 3 ? (encounterRoll === 1 ? "noturno" : "diurno") : null;
  return {
    update: {day: ship.day + 1, provisions: ship.provisions - consumed, morale,
      encounterCounter: checked ? 0 : counter, travelled: ship.travelled + pace},
    pace, consumed, shortage, checked, encounter,
    mutinyCheck: shortage && ship.sailors > 0 && morale === 0
  };
}

export function needsEncounterCheck(ship) {
  return ship.incursion && !ship.safeHaven && ship.encounterCounter + 1 >= DANGER[ship.danger];
}

export function validateShip(ship) {
  if (ship.hull > ship.hullMax) throw new Error("O Casco atual excede o máximo.");
  if (ship.crewMin > ship.crewMax || ship.living > ship.crewMax || ship.operational > ship.crewMax ||
      ship.sailors > ship.crewMax) throw new Error("Confira os limites de tripulação.");
  if (ship.propulsion === "remo" && !ship.rowPace || ship.propulsion === "vela" && !ship.sailPace) {
    throw new Error("A propulsão selecionada precisa ter Ritmo.");
  }
  if (ship.safeHaven && !ship.anchored) throw new Error("Um refúgio seguro exige ancoragem.");
}
