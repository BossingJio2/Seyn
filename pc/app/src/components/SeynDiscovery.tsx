import { useEffect, useState } from 'react';
const notes = [["GOOD VIBES", "Find your frequency.", "A little louder. A little freer. Enjoy the music."], ["A LITTLE REMINDER", "One day at a time.", "You don't have to finish everything today. Small steps count."], ["TAKE FIVE", "Rest is productive, too.", "Take a break, grab a snack, and play something you like."], ["TODAY'S MOOD", "Good songs, good energy.", "A little music can make an ordinary day feel better."], ["KEEP GOING", "Progress over perfection.", "Every small win is still a win."], ["SLOW MORNINGS", "At your own pace.", "No rush. Some days are made for slow songs."], ["LITTLE JOYS", "Make time for fun.", "Even a busy day deserves a favorite song."], ["AFTER HOURS", "Time to unwind.", "Turn down the stress and turn up the playlist."], ["GOOD COMPANY", "Music for every mood.", "Happy, tired, focused, or just bored — there's a song for that."], ["YOUR SOUNDTRACK", "Today, your way.", "Pick a song that matches your energy, or changes it."], ["PLOT TWIST", "You deserve a break.", "Yes, even if your to-do list disagrees."], ["STAY CURIOUS", "Discover something new.", "Your next favorite song might be one tap away."]];
export function SeynDiscovery() {
  const [i,setI] = useState(0);
  const [paused,setPaused] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    if (paused) return;
    const timer = window.setTimeout(() => setI((v) => (v + 1) % notes.length), 12000);
    return () => window.clearTimeout(timer);
  }, [i,paused]);
  const note = notes[i]!;
  return <section aria-label="Seyn discovery" className="seyn-discovery">
    <div key={i} className="seyn-note">
      <div className="seyn-kicker">SEYN / {note[0]}</div>
      <h2>{note[1]}</h2>
      <p>{note[2]}</p>
    </div>
    <div className="seyn-note-actions">
      <span>{i+1} / {notes.length}</span>
      <button onClick={() => setPaused(!paused)}>{paused ? 'Resume' : 'Pause'}</button>
      <button onClick={() => setI((i+1)%notes.length)}>Next note →</button>
    </div>
  </section>;
}
