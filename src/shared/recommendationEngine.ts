import { SoundDNA, Recommendation, AudioState } from './types';

export function generateRecommendations(dna: SoundDNA, currentState: AudioState, currentRecommendations: Recommendation[]): Recommendation[] {
  const recommendations: Recommendation[] = [...currentRecommendations];
  
  const totalMinutes =
    dna.listeningHabits.musicMinutes +
    dna.listeningHabits.movieMinutes +
    dna.listeningHabits.gamingMinutes +
    dna.listeningHabits.podcastMinutes;

  // Rule 1: Dialogue Enhancer for Movies
  const movieMinutes = dna.listeningHabits.movieMinutes;
  const isMovieLover = totalMinutes > 0 && (movieMinutes / totalMinutes) >= 0.25;
  const dialogueRecId = 'rec-dialogue-movies';
  
  if (isMovieLover && !currentState.dialogueEnhancer && totalMinutes >= 5) {
    if (!recommendations.some(r => r.id === dialogueRecId)) {
      recommendations.push({
        id: dialogueRecId,
        type: 'dialogue-movies',
        title: 'Dialogue Enhancer for Movies',
        text: 'We noticed you watch a lot of movies. Enable Dialogue Enhancer to boost speech clarity?',
        reasons: [
          `Movies represent ${Math.round((movieMinutes / totalMinutes) * 100)}% of your listening.`,
          `Dialogue preference: ${Math.round(dna.preferences.dialogue * 100)}% bias.`
        ],
        actionType: 'apply_dialogue',
        actionValue: true,
        applied: false,
        dismissed: false
      });
    }
  } else {
    // If condition is no longer met, clean up or mark resolved unless applied
    const idx = recommendations.findIndex(r => r.id === dialogueRecId);
    if (idx !== -1 && !recommendations[idx].applied && !recommendations[idx].dismissed) {
      recommendations.splice(idx, 1);
    }
  }

  // Rule 2: Tighter Bass Boost
  const isBassLover = dna.preferences.bass > 0.4;
  const bassRecId = 'rec-tighter-bass';
  if (isBassLover && currentState.listeningMode !== 'bass' && totalMinutes >= 5) {
    if (!recommendations.some(r => r.id === bassRecId)) {
      recommendations.push({
        id: bassRecId,
        type: 'tighter-bass',
        title: 'Activate Bass Boost Mode',
        text: 'Your profile suggests you enjoy deep, punchy low-ends. Switch to Bass Boost listening mode?',
        reasons: [
          `Bass preference score: +${Math.round(dna.preferences.bass * 100)}% above average.`,
          `Low-end punch definition preference detected.`
        ],
        actionType: 'apply_listening_mode',
        actionValue: 'bass',
        applied: false,
        dismissed: false
      });
    }
  } else {
    const idx = recommendations.findIndex(r => r.id === bassRecId);
    if (idx !== -1 && !recommendations[idx].applied && !recommendations[idx].dismissed) {
      recommendations.splice(idx, 1);
    }
  }

  // Rule 3: Reference Mode
  const isFlatLover = Math.abs(dna.preferences.bass) < 0.15 && 
                      Math.abs(dna.preferences.warmth) < 0.15 && 
                      Math.abs(dna.preferences.treble) < 0.15;
  const refRecId = 'rec-reference-mode';
  if (isFlatLover && currentState.listeningMode !== 'none' && totalMinutes >= 10) {
    if (!recommendations.some(r => r.id === refRecId)) {
      recommendations.push({
        id: refRecId,
        type: 'reference-mode',
        title: 'Switch to Reference Mode',
        text: 'You prefer a balanced, uncolored studio sound. Activate Reference Mode?',
        reasons: [
          `All frequency preferences close to flat (studio standard).`,
          `Estimated preference stability: high.`
        ],
        actionType: 'apply_listening_mode',
        actionValue: 'none',
        applied: false,
        dismissed: false
      });
    }
  } else {
    const idx = recommendations.findIndex(r => r.id === refRecId);
    if (idx !== -1 && !recommendations[idx].applied && !recommendations[idx].dismissed) {
      recommendations.splice(idx, 1);
    }
  }

  return recommendations;
}
