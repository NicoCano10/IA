import React, { useState, useEffect, useCallback } from 'react';
import { GoogleGenAI } from "@google/genai";
import {
  TeamDetails,
  LeagueData,
  findKnownTeam,
  generarUrlEscudoOneFootball,
  calculateChampionshipProbability,
  teamSchema,
  matchSchema,
  leagueStandingsSchema,
  colombianLeagueStandingsSchema,
  JerseyInfo,
} from './utils.ts';
import TeamDisplay from './components/TeamDisplay.tsx';

const App = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [teamDetails, setTeamDetails] = useState<TeamDetails | null>(null);
  const [activeInfo, setActiveInfo] = useState<string | null>(null);
  const [infoContent, setInfoContent] = useState<any>('');
  const [isLoading, setIsLoading] = useState(false);
  const [isInfoLoading, setIsInfoLoading] = useState(false);
  const [error, setError] = useState('');
  const [ai, setAi] = useState<GoogleGenAI | null>(null);

  useEffect(() => {
    try {
      if (import.meta.env.VITE_GEMINI_API_KEY) {
        setAi(new GoogleGenAI({ apiKey: import.meta.env.VITE_GEMINI_API_KEY}));
      }
    } catch (e) {
      console.error("Failed to initialize GoogleGenAI:", e);
      setError("Error en la configuración de la API. Por favor, verifica la clave.");
    }
  }, []);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim() || !ai) return;

    setIsLoading(true);
    setError('');
    setTeamDetails(null);
    setActiveInfo(null);

    const knownTeam = findKnownTeam(searchQuery);

    try {
      let partialTeamDetails: Omit<TeamDetails, 'strTeamBadge'> | null = null;
      let badgeUrl: string = 'https://www.thesportsdb.com/images/misc/badge.png';

      const sportsDbResponse = await fetch(`https://www.thesportsdb.com/api/v1/json/123/searchteams.php?t=${encodeURIComponent(searchQuery)}`);
      const sportsDbData = await sportsDbResponse.json();

      if (sportsDbData && sportsDbData.teams) {
        const teamData = sportsDbData.teams[0];

        if (knownTeam) {
          badgeUrl = generarUrlEscudoOneFootball(knownTeam.id);
        } else if (teamData.strTeamBadge) {
          badgeUrl = teamData.strTeamBadge;
        }

        const leagueKeyResponse = await ai.models.generateContent({
          model: "gemini-2.5-flash",
          contents: `Provide just the API key for The Odds API for the league: "${teamData.strLeague}". For example, for the English Premier League, return 'soccer_epl'. For the Colombian Primera A, return 'soccer_colombia_primera_a'. Return only the key.`,
        });
        const leagueKey = leagueKeyResponse.text.trim();

        partialTeamDetails = {
          idTeam: teamData.idTeam,
          strTeam: teamData.strTeam,
          strManager: teamData.strManager,
          strStadium: teamData.strStadium,
          strLeague: teamData.strLeague,
          strLeagueKey: leagueKey,
        };
      } else {
        const prompt = `Busca la información del equipo de fútbol "${searchQuery}". Necesito el nombre del entrenador, el estadio, la liga en la que compite y la clave de esa liga para 'The Odds API' (ej. para la Premier League es 'soccer_epl').`;
        const response = await ai.models.generateContent({
          model: "gemini-2.5-flash",
          contents: prompt,
          config: {
            responseMimeType: "application/json",
            responseSchema: teamSchema,
          },
        });
        partialTeamDetails = JSON.parse(response.text);

        if (knownTeam) {
          badgeUrl = generarUrlEscudoOneFootball(knownTeam.id);
        }
      }

      if (partialTeamDetails) {
        const finalTeamDetails: TeamDetails = { ...partialTeamDetails, strTeamBadge: badgeUrl };
        setTeamDetails(finalTeamDetails);
      } else {
        throw new Error(`No se pudo encontrar datos para el equipo "${searchQuery}"`);
      }
    } catch (err) {
      console.error("API Error:", err);
      setError(`No se encontró información detallada para "${searchQuery}".`);
    } finally {
      setIsLoading(false);
    }
  };

  const getInfo = useCallback(async (infoType: string) => {
    if (!teamDetails?.strTeam || !ai) return;

    setActiveInfo(infoType);
    setIsInfoLoading(true);
    setInfoContent('');

    if (infoType === 'match' && teamDetails.idTeam) {
      try {
        const response = await fetch(`https://www.thesportsdb.com/api/v1/json/123/eventsnext.php?id=${teamDetails.idTeam}`);
        if (!response.ok) throw new Error('Failed to fetch from TheSportsDB');
        const data = await response.json();
        if (data.events && data.events.length > 0) {
          setInfoContent(data.events[0]);
          setIsInfoLoading(false);
          return;
        }
      } catch (e) {
        console.error("TheSportsDB Next Match API Error:", e);
      }
    }
    
    if (infoType === 'jersey') {
        try {
            const prompt = `Usando la búsqueda de Google, encuentra el precio de la camiseta local (home jersey) más reciente del equipo '${teamDetails.strTeam}'. Indica el precio y la moneda. Además, proporciona un enlace a la tienda oficial del equipo o a un distribuidor importante para comprarla.`;
            const jerseyResponse = await ai.models.generateContent({
                model: "gemini-2.5-flash",
                contents: prompt,
                config: { tools: [{ googleSearch: {} }] },
            });
            const sources = (jerseyResponse.candidates?.[0]?.groundingMetadata?.groundingChunks ?? []).map((chunk: any) => chunk.web).filter((web: any) => web && web.uri);
            setInfoContent({ text: jerseyResponse.text, sources: sources });
        } catch (err) {
            console.error(`Error fetching info for ${infoType}:`, err);
            setInfoContent(`No se pudo obtener la información de "${infoType}".`);
        } finally {
            setIsInfoLoading(false);
        }
        return;
    }

    if (infoType === 'odds') {
      const ODDS_API_KEY = '15b2e5c3f7b3d05290113bce82c7ab27';
      if (!teamDetails.strLeagueKey) {
        setInfoContent("No se encontró la clave de la liga para obtener cuotas.");
        setIsInfoLoading(false);
        return;
      }
      try {
        const url = `https://api.the-odds-api.com/v4/sports/${teamDetails.strLeagueKey}/odds/?apiKey=${ODDS_API_KEY}&regions=us&markets=h2h`;
        const apiResponse = await fetch(url);

        if (!apiResponse.ok) {
           const errorData = await apiResponse.json();
           throw new Error(errorData.message || 'Error al obtener cuotas.');
        }
        const data = await apiResponse.json();
        const teamNameNormalized = teamDetails.strTeam.toLowerCase();
        const relevantMatches = data.filter((event: any) => event.home_team.toLowerCase().includes(teamNameNormalized) || event.away_team.toLowerCase().includes(teamNameNormalized));
        setInfoContent(relevantMatches.length > 0 ? relevantMatches : data);
      } catch (err: any) {
        setInfoContent(err.message || "No se pudo obtener la información de cuotas.");
      } finally {
        setIsInfoLoading(false);
      }
      return;
    }

    try {
      let prompt = '';
      let schema: object | null = null;
      switch (infoType) {
        case 'match':
          prompt = `Cuál es el próximo partido REAL para el equipo ${teamDetails.strTeam}? Devuelve la fecha y hora de inicio en el formato ISO 8601 requerido.`;
          schema = matchSchema;
          break;
        case 'rumor':
          prompt = `Genera un rumor de fichaje corto y creíble para el equipo ${teamDetails.strTeam}.`;
          break;
        case 'probability':
          prompt = `Genera una tabla de clasificación simulada pero realista para la liga '${teamDetails.strLeague}'. Incluye los 6 mejores equipos, asegurándote de que '${teamDetails.strTeam}' esté entre ellos. Para cada equipo, proporciona: nombre, puntos actuales, partidos restantes (basado en una temporada de 38 partidos), goles a favor, goles en contra, y una lista con los resultados de los últimos 5 partidos (usa 3 para victoria, 1 para empate, 0 para derrota).`;
          schema = leagueStandingsSchema;
          break;
        case 'standings':
            prompt = `Provide the current official league standings table for the '${teamDetails.strLeague}'. Include the top 15 teams with their position, full team name, points, games played, wins, draws, losses, and goal difference.`;
            schema = colombianLeagueStandingsSchema;
            break;
        default:
          setIsInfoLoading(false);
          return;
      }

      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt,
        ...(schema && { config: { responseMimeType: "application/json", responseSchema: schema } })
      });
      
      if (infoType === 'probability') {
        const leagueData: LeagueData = JSON.parse(response.text);
        const probability = calculateChampionshipProbability(leagueData, teamDetails.strTeam);
        setInfoContent({ probability: probability * 100 });
      } else if (schema) {
        setInfoContent(JSON.parse(response.text));
      } else {
        setInfoContent(response.text);
      }
    } catch (err) {
      console.error(`Error fetching info for ${infoType}:`, err);
      setInfoContent(`No se pudo obtener la información de "${infoType}".`);
    } finally {
      setIsInfoLoading(false);
    }
  }, [ai, teamDetails]);

  return (
    <div className="container">
      <header>
        <h1>Match Mate</h1>
        <p className="subtitle">Tu asistente de fútbol con IA</p>
      </header>
      <main>
        <div className="search-card">
          <form onSubmit={handleSearch}>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Busca tu equipo de fútbol..."
              aria-label="Buscar equipo de fútbol"
              disabled={isLoading}
            />
            <button type="submit" disabled={isLoading || !searchQuery.trim()}>
              {isLoading ? 'Buscando...' : 'Buscar'}
            </button>
          </form>
        </div>
        
        {isLoading && <div className="spinner-container"><div className="spinner"></div></div>}
        {error && <p className="error-text">{error}</p>}
        
        {teamDetails && (
          <TeamDisplay
            teamDetails={teamDetails}
            activeInfo={activeInfo}
            isInfoLoading={isInfoLoading}
            infoContent={infoContent}
            getInfo={getInfo}
          />
        )}
      </main>
      <footer>
        <p>Potenciado por la IA de Google Gemini y datos de TheSportsDB & The Odds API.</p>
      </footer>
    </div>
  );
};

export default App;
