import { Type } from "@google/genai";

// --- START: Types ---
export interface TeamDetails {
  idTeam?: string;
  strTeam: string;
  strTeamBadge: string;
  strManager: string;
  strStadium: string;
  strLeague: string;
  strLeagueKey: string;
}

export interface SportsDbEvent {
  idEvent: string;
  strEvent: string;
  strHomeTeam: string;
  strAwayTeam: string;
  dateEvent: string;
  dateEventLocal?: string;
  strTime: string;
  strTimeLocal?: string;
  strVenue: string;
  strThumb: string | null;
}

export interface StandingTeam {
  nombre: string;
  puntos: number;
  partidos_restantes: number;
  goles_a_favor: number;
  goles_en_contra: number;
  ultimos_5_partidos: number[];
}

export interface LeagueData {
  equipos: StandingTeam[];
}

export interface ProbabilityContent {
  probability: number;
}

export interface StandingsContent {
  standings: any[];
}

export interface JerseyInfo {
  text: string;
  sources: { uri: string; title: string }[];
}


// --- START: Logic for high-quality team badges ---
export const generarUrlEscudoOneFootball = (teamId: string, width: number = 128, dpr: number = 2): string => {
    const baseImageUrl = `https://images.onefootball.com/icons/teams/164/${teamId}.png`;
    return `https://image-service.onefootball.com/transform?w=${width}&dpr=${dpr}&image=${baseImageUrl}`;
};

const oneFootballTeamIdMap: { [key: string]: string } = {
    "millonarios fc": "1694",
    "atlético nacional": "2068",
    "américa de cali": "4023",
    "independiente santa fe": "1697",
    "junior fc": "2300",
    "deportivo cali": "2301",
    "once caldas": "2304",
    "deportes tolima": "1679",
    "envigado fc": "2302",
    "alianza fc": "2305",
    "la equidad": "2057",
    "independiente medellín": "2308",
    "deportivo pasto": "2063",
    "boyacá chicó": "2306",
    "fortaleza ceif": "2390",
    "atlético bucaramanga": "4708",
    "unión magdalena": "4702",
    "llaneros fc": "4706",
    "real madrid cf": "26",
    "manchester united": "21",
    "liverpool fc": "18",
    "bayern munich": "6",
    "boca juniors": "1696",
    "river plate": "1829"
};

export const findKnownTeam = (teamName: string): { name: string, id: string } | undefined => {
    const normalizedTeamName = teamName.toLowerCase().trim();
    for (const key in oneFootballTeamIdMap) {
        if (key.includes(normalizedTeamName) || normalizedTeamName.includes(key)) {
            return { name: key, id: oneFootballTeamIdMap[key] };
        }
    }
    return undefined;
};


// --- START: Probability Calculator ---
export const calculateChampionshipProbability = (leagueData: LeagueData, teamName: string): number => {
    const PUNTOS_POR_VICTORIA = 3;
    const equipos = leagueData.equipos;
    const equipoAnalizado = equipos.find(e => e.nombre.toLowerCase() === teamName.toLowerCase());

    if (!equipoAnalizado) return 0.0;

    const puntosActuales = equipoAnalizado.puntos;
    const partidosRestantes = equipoAnalizado.partidos_restantes;
    const maxPuntosPosibles = puntosActuales + (partidosRestantes * PUNTOS_POR_VICTORIA);

    const puntosTotalesLiga = equipos.reduce((sum, e) => sum + e.puntos, 0);
    const pesoPuntosActuales = puntosTotalesLiga > 0 ? puntosActuales / puntosTotalesLiga : 0;

    const rendimientoReciente = equipoAnalizado.ultimos_5_partidos.reduce((a, b) => a + b, 0) / (equipoAnalizado.ultimos_5_partidos.length * 3);

    const diferenciaGoles = equipoAnalizado.goles_a_favor - equipoAnalizado.goles_en_contra;
    const todasDiferencias = equipos.map(e => e.goles_a_favor - e.goles_en_contra);
    const maxDiff = Math.max(...todasDiferencias);
    const minDiff = Math.min(...todasDiferencias);
    const pesoDiferenciaGoles = (maxDiff - minDiff) > 0 ? (diferenciaGoles - minDiff) / (maxDiff - minDiff) : 0;

    let equiposConMasPuntosPosibles = 0;
    equipos.forEach(otroEquipo => {
      if (otroEquipo.nombre.toLowerCase() !== teamName.toLowerCase()) {
        const otrosMaxPuntosPosibles = otroEquipo.puntos + (otroEquipo.partidos_restantes * PUNTOS_POR_VICTORIA);
        if (otrosMaxPuntosPosibles >= puntosActuales) {
          equiposConMasPuntosPosibles++;
        }
      }
    });
    const pesoRivales = equipos.length > 1 ? 1 - (equiposConMasPuntosPosibles / (equipos.length - 1)) : 1;

    const probabilidad = (
      0.45 * pesoPuntosActuales +
      0.25 * rendimientoReciente +
      0.15 * pesoDiferenciaGoles +
      0.15 * pesoRivales
    );

    return Math.max(0.0, Math.min(1.0, probabilidad));
};


// --- START: Schemas ---
export const teamSchema = {
    type: Type.OBJECT,
    properties: {
      strTeam: { type: Type.STRING, description: "Nombre del equipo" },
      strManager: { type: Type.STRING, description: "Nombre del entrenador actual" },
      strStadium: { type: Type.STRING, description: "Nombre del estadio del equipo" },
      strLeague: { type: Type.STRING, description: "Liga en la que compite el equipo" },
      strLeagueKey: { type: Type.STRING, description: "La clave de la liga del equipo para la API 'The Odds API'. Por ejemplo, para La Liga de España es 'soccer_spain_la_liga', para la Premier League es 'soccer_epl'. Para la liga de Colombia es 'soccer_colombia_primera_a'. Encuentra la clave correcta." },
    },
    required: ["strTeam", "strManager", "strStadium", "strLeague", "strLeagueKey"]
};

export const matchSchema = {
    type: Type.OBJECT,
    properties: {
      strEvent: { type: Type.STRING, description: "Nombre del evento/partido (ej: Equipo A vs Equipo B)" },
      commence_time: { type: Type.STRING, description: "La fecha y hora de inicio del partido REAL y FUTURA en formato ISO 8601 (ej: 2024-08-03T19:00:00Z). Debe ser la fecha oficial." },
      strVenue: { type: Type.STRING, description: "Lugar o estadio del evento" },
    },
    required: ["strEvent", "commence_time", "strVenue"]
};
  
export const leagueStandingsSchema = {
    type: Type.OBJECT,
    properties: {
      equipos: {
        type: Type.ARRAY,
        description: "Lista de los 6 mejores equipos de la liga.",
        items: {
          type: Type.OBJECT,
          properties: {
            nombre: { type: Type.STRING, description: "Nombre del equipo." },
            puntos: { type: Type.INTEGER, description: "Puntos actuales en la liga." },
            partidos_restantes: { type: Type.INTEGER, description: "Número de partidos que quedan por jugar." },
            goles_a_favor: { type: Type.INTEGER, description: "Total de goles marcados." },
            goles_en_contra: { type: Type.INTEGER, description: "Total de goles recibidos." },
            ultimos_5_partidos: {
              type: Type.ARRAY,
              description: "Resultados de los últimos 5 partidos (3=victoria, 1=empate, 0=derrota).",
              items: { type: Type.INTEGER }
            }
          },
          required: ["nombre", "puntos", "partidos_restantes", "goles_a_favor", "goles_en_contra", "ultimos_5_partidos"]
        }
      }
    },
    required: ["equipos"]
};
    
export const colombianLeagueStandingsSchema = {
    type: Type.OBJECT,
    properties: {
      standings: {
        type: Type.ARRAY,
        description: "Lista de equipos en la tabla de clasificación de la liga.",
        items: {
          type: Type.OBJECT,
          properties: {
            position: { type: Type.INTEGER, description: "Posición en la tabla." },
            teamName: { type: Type.STRING, description: "Nombre del equipo." },
            points: { type: Type.INTEGER, description: "Puntos totales." },
            played: { type: Type.INTEGER, description: "Partidos jugados." },
            wins: { type: Type.INTEGER, description: "Partidos ganados." },
            draws: { type: Type.INTEGER, description: "Partidos empatados." },
            losses: { type: Type.INTEGER, description: "Partidos perdidos." },
            goalDifference: { type: Type.INTEGER, description: "Diferencia de goles." }
          },
          required: ["position", "teamName", "points", "played", "wins", "draws", "losses", "goalDifference"]
        }
      }
    },
    required: ["standings"]
};
