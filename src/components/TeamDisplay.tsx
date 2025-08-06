import React from 'react';
import { TeamDetails, ProbabilityContent, StandingsContent, JerseyInfo } from '../utils.ts';

interface TeamDisplayProps {
  teamDetails: TeamDetails;
  activeInfo: string | null;
  isInfoLoading: boolean;
  infoContent: any;
  getInfo: (infoType: string) => Promise<void>;
}

const TeamDisplay: React.FC<TeamDisplayProps> = ({
  teamDetails,
  activeInfo,
  isInfoLoading,
  infoContent,
  getInfo
}) => {
  const renderInfoContent = () => {
    if (isInfoLoading) {
      return <div className="spinner"></div>;
    }
    if (!infoContent) return null;

    if (activeInfo === 'rumor') {
      return <p className="info-text">{infoContent as string}</p>;
    }
    
    if (activeInfo === 'match') {
      const match = infoContent as any;
      const eventTime = match.commence_time ? new Date(match.commence_time) : new Date(`${match.dateEvent}T${match.strTime}`);
      const localTime = match.dateEventLocal && match.strTimeLocal ? new Date(`${match.dateEventLocal}T${match.strTimeLocal}`) : eventTime;

      return (
          <div className="match-card">
              <h3>Próximo Partido</h3>
              <p className="match-title">{match.strEvent}</p>
              <p className="match-date">
                {localTime.toLocaleDateString('es-ES', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
              </p>
              <p className="match-time">
                {localTime.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })} (Hora Local)
              </p>
              <p className="match-venue">{match.strVenue}</p>
              {match.strThumb && <img src={match.strThumb} alt="Match thumbnail" className="match-thumb"/>}
          </div>
      );
    }

    if (activeInfo === 'probability') {
      const { probability } = infoContent as ProbabilityContent;
      return (
        <div className="probability-display">
          <h3>Probabilidad de ser Campeón</h3>
          <div className="probability-circle">
            <span>{probability.toFixed(1)}%</span>
          </div>
          <p>Basado en un análisis de la tabla actual, partidos restantes y rendimiento reciente.</p>
        </div>
      );
    }

    if (activeInfo === 'standings') {
        const content = infoContent as StandingsContent;
        if (typeof infoContent === 'string' || !content.standings) {
            return <p className="info-text error-text">{typeof infoContent === 'string' ? infoContent : 'No se pudo cargar la clasificación.'}</p>;
        }
        const standingsData = content.standings as any[];
      
        return (
            <div className="standings-container">
                <h3>Clasificación - {teamDetails?.strLeague}</h3>
                <table className="standings-table">
                    <thead>
                        <tr>
                            <th>#</th>
                            <th>Equipo</th>
                            <th>Pts</th>
                            <th>PJ</th>
                            <th>G</th>
                            <th>E</th>
                            <th>P</th>
                            <th>DG</th>
                        </tr>
                    </thead>
                    <tbody>
                        {standingsData.map(team => {
                            const isCurrentTeam = team.teamName.toLowerCase().includes(teamDetails!.strTeam.toLowerCase());
                            return (
                                <tr key={team.position} className={isCurrentTeam ? 'current-team' : ''}>
                                    <td>{team.position}</td>
                                    <td>{team.teamName}</td>
                                    <td><strong>{team.points}</strong></td>
                                    <td>{team.played}</td>
                                    <td>{team.wins}</td>
                                    <td>{team.draws}</td>
                                    <td>{team.losses}</td>
                                    <td>{team.goalDifference}</td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        );
    }

    if (activeInfo === 'odds') {
      if (typeof infoContent === 'string') {
        return <p className="info-text error-text">{infoContent}</p>;
      }
      const oddsData = infoContent as any[];
      if (oddsData.length === 0) {
        return <p className="info-text">No hay cuotas disponibles para los próximos partidos de esta liga.</p>;
      }
      return (
        <div className="odds-container">
          <h3>Cuotas de Apuestas (H2H)</h3>
          {oddsData.map(match => (
            <div key={match.id} className="odds-match">
              <p className="odds-match-title">{match.home_team} vs {match.away_team}</p>
              <p className="odds-match-time">{new Date(match.commence_time).toLocaleString('es-ES')}</p>
              {match.bookmakers.map((bookmaker: any) => {
                const h2hMarket = bookmaker.markets.find((m: any) => m.key === 'h2h');
                if (!h2hMarket) return null;
                const homeOutcome = h2hMarket.outcomes.find((o: any) => o.name === match.home_team);
                const awayOutcome = h2hMarket.outcomes.find((o: any) => o.name === match.away_team);
                const drawOutcome = h2hMarket.outcomes.find((o: any) => o.name !== match.home_team && o.name !== match.away_team);
                return (
                  <div key={bookmaker.key} className="bookmaker-odds">
                    <h5 className="bookmaker-title">{bookmaker.title}</h5>
                    <div className="odds-values">
                      <div className="odd"><span>Local</span><strong>{homeOutcome?.price || 'N/A'}</strong></div>
                      <div className="odd"><span>Empate</span><strong>{drawOutcome?.price || 'N/A'}</strong></div>
                      <div className="odd"><span>Visitante</span><strong>{awayOutcome?.price || 'N/A'}</strong></div>
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
          <p className="odds-disclaimer">Cuotas proporcionadas por The Odds API. Sujetas a cambio.</p>
        </div>
      );
    }
    
    if (activeInfo === 'jersey') {
        const content = infoContent as JerseyInfo;
        if (typeof content === 'string' || !content.text) {
            return <p className="info-text error-text">{typeof content === 'string' ? content : 'No se pudo cargar la información.'}</p>;
        }
        return (
            <div className="jersey-info-container">
                <h3>Precio de la Camiseta</h3>
                <p className="jersey-price-text">{content.text}</p>
                {content.sources && content.sources.length > 0 && (
                    <div className="sources-container">
                        <h4>Fuentes y Tiendas:</h4>
                        <ul>
                            {content.sources.map((source, index) => (
                                <li key={index}>
                                    <a href={source.uri} target="_blank" rel="noopener noreferrer">
                                        {source.title || source.uri}
                                    </a>
                                </li>
                            ))}
                        </ul>
                    </div>
                )}
            </div>
        );
    }
    return null;
  };

  const isColombianTeam = teamDetails?.strLeagueKey === 'soccer_colombia_primera_a';

  return (
    <div className="team-details-card">
      <div className="team-header">
        <img
          src={teamDetails.strTeamBadge}
          alt={`Escudo de ${teamDetails.strTeam}`}
          className="team-badge"
          onError={(e) => { e.currentTarget.src = 'https://www.thesportsdb.com/images/misc/badge.png'; }}
        />
        <div className="team-info">
          <h2>{teamDetails.strTeam}</h2>
          <p>{teamDetails.strLeague}</p>
          <p><strong>Entrenador:</strong> {teamDetails.strManager}</p>
          <p><strong>Estadio:</strong> {teamDetails.strStadium}</p>
        </div>
      </div>

      <nav className="info-tabs">
        <button onClick={() => getInfo('match')} className={activeInfo === 'match' ? 'active' : ''} disabled={isInfoLoading}>Próximo Partido</button>
        {isColombianTeam ? (
          <button onClick={() => getInfo('standings')} className={activeInfo === 'standings' ? 'active' : ''} disabled={isInfoLoading}>Clasificación</button>
        ) : (
          <button onClick={() => getInfo('odds')} className={activeInfo === 'odds' ? 'active' : ''} disabled={isInfoLoading}>Cuotas</button>
        )}
        <button onClick={() => getInfo('probability')} className={activeInfo === 'probability' ? 'active' : ''} disabled={isInfoLoading}>Probabilidad</button>
        <button onClick={() => getInfo('rumor')} className={activeInfo === 'rumor' ? 'active' : ''} disabled={isInfoLoading}>Rumores</button>
        <button onClick={() => getInfo('jersey')} className={activeInfo === 'jersey' ? 'active' : ''} disabled={isInfoLoading}>Precio Camiseta</button>
      </nav>

      <div className="info-content">
        {renderInfoContent()}
      </div>
    </div>
  );
};

export default TeamDisplay;
