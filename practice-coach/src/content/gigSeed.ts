/**
 * Clay's 2 Shades of Soul set, as an example gig: titles, artists, keys and
 * the cuts, from his setlist document. Dec 3: Clay scrapped the number charts
 * transcribed from his handwritten "Charts v3" pages; the coach drafts charts
 * on demand instead ("Draft charts for N songs" on the setlist). No lyrics
 * live in the repo (copyright); the app fetches them.
 */
export type SeedSong = { title: string; artist?: string; key: string; cut?: boolean }

export const TWO_SHADES: { name: string; songs: SeedSong[] } = {
  name: '2 Shades of Soul',
  songs: [
    { title: 'Dock of the Bay', artist: 'Otis Redding', key: 'G' },
    { title: "Isn't She Lovely", artist: 'Stevie Wonder', key: 'F' },
    { title: 'Georgia on My Mind', artist: 'Ray Charles', key: 'G' },
    { title: 'My Girl', artist: 'The Temptations', key: 'C' },
    { title: "Cruisin'", artist: 'Smokey Robinson', key: 'E', cut: true },
    { title: 'Easy', artist: 'Commodores', key: 'G' },
    { title: 'Lovely Day', artist: 'Bill Withers', key: 'E' },
    { title: "Ain't No Sunshine", artist: 'Bill Withers', key: 'C' },
    { title: 'Heard It Through the Grapevine', artist: 'Marvin Gaye', key: 'Cm' },
    { title: 'Respect', artist: 'Aretha Franklin', key: 'C' },
    { title: 'I Feel Good', artist: 'James Brown', key: 'C' },
    { title: 'Stand by Me', artist: 'Ben E. King', key: 'Ab' },
    { title: 'Tennessee Whiskey', artist: 'Chris Stapleton', key: 'A', cut: true },
    { title: 'Wildflowers and Wine', key: 'G', cut: true },
    { title: 'Really Love', artist: "D'Angelo", key: 'G', cut: true },
    { title: 'Ooo Baby Baby', artist: 'Smokey Robinson', key: 'F', cut: true },
    { title: 'Lenny', artist: 'Stevie Ray Vaughan', key: 'E' },
    { title: "Let's Get It On", artist: 'Marvin Gaye', key: 'C', cut: true },
    { title: 'At Last', artist: 'Etta James', key: 'F' },
    { title: 'Soothe Me', artist: 'Sam & Dave', key: 'Ab', cut: true },
    { title: 'The Way You Make Me Feel', artist: 'Michael Jackson', key: 'G', cut: true },
    { title: 'All the Way', key: 'B', cut: true },
    { title: 'Stormy Monday', artist: 'T-Bone Walker', key: 'G' },
    { title: 'Route 66', artist: 'Nat King Cole', key: 'G' },
    { title: 'Fly Me to the Moon', artist: 'Frank Sinatra', key: 'C' },
    { title: 'Summertime', artist: 'George Gershwin', key: 'G' },
    { title: 'Sunny', artist: 'Bobby Hebb', key: 'Am' },
    { title: 'You Are the Sunshine of My Life', artist: 'Stevie Wonder', key: 'C' },
    { title: 'Dancing in the Moonlight', artist: 'King Harvest', key: 'Eb' },
    { title: "Don't Know Why", artist: 'Norah Jones', key: 'Bb' },
    { title: 'La Vie en Rose', artist: 'Édith Piaf', key: 'G' },
    { title: 'People Get Ready', artist: 'Curtis Mayfield', key: 'A' },
    { title: 'Three Little Birds', artist: 'Bob Marley', key: 'Eb' },
  ],
}
