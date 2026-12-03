/**
 * Clay's 2 Shades of Soul set, as an example gig: titles, keys and the number
 * charts transcribed from his handwritten charts. No lyrics live in the repo
 * (they're copyrighted); the lyric sheet is pasted in from his own file.
 * Bars: "|" separates bars, "%" repeats the last bar, ":||" closes a repeat.
 */
export type SeedSection = { label: string; bars?: string; repeat?: number; note?: string }
export type SeedSong = { title: string; artist?: string; key: string; sections: SeedSection[]; form?: string[]; notes?: string; cut?: boolean }

export const TWO_SHADES: { name: string; songs: SeedSong[] } = {
  name: '2 Shades of Soul',
  songs: [
    {
      title: 'Dock of the Bay',
      artist: 'Otis Redding',
      key: 'G',
      sections: [
        { label: 'I', bars: '| 1 | % | % | % |' },
        { label: 'V', bars: '| 17 | 37 | 47 | 27 :||' },
        { label: 'C', bars: '| 1 | 6 | 1 | 6 | 1 | 27 | 1 | 6 |' },
        { label: 'Bridge', bars: '| 1 5 | 4 | 1 5 | 4 | 1 5 | 4 | b7 | 5 |' },
      ],
      form: ['I', 'V', 'C', 'V', 'C', 'Bridge', 'V', 'C', 'C (cut)'],
    },
    {
      title: "Isn't She Lovely",
      artist: 'Stevie Wonder',
      key: 'F',
      sections: [
        { label: 'A', bars: '| 6-7 | 27 | 2-7 57 | 1 |' },
        { label: 'B', bars: '| 4Δ | 37(b13) | 6-7 | 27 | 2-7 | 511 | 1 lick | % |' },
      ],
      form: ['A', 'A', 'B'],
    },
    {
      title: 'Georgia on My Mind',
      artist: 'Ray Charles',
      key: 'G',
      sections: [
        { label: 'A', bars: '| 17 | 37 | 6-7 /5 | 4Δ | 4#° | 17 | 67 | 2-7 | 57 | 17 | 4/1 17 | 57 |' },
        { label: 'B', bars: '| 6-7 | 2-7 | 6-7 | 2-7 | 6-7 | 2-7 | 6-7 | 27 | 6-7 | 2-7 | 6-7 | 37 | 3-7 | b3-7 | 2-7 | 57 |' },
      ],
      form: ['A', 'A', 'B', 'A', 'A (solo)', 'B', 'A'],
    },
    {
      title: 'My Girl',
      artist: 'The Temptations',
      key: 'C',
      sections: [
        { label: 'I', bars: '| 1 | % | 4 | 5 |' },
        { label: 'V', bars: '| 1 | 4 | 1 | % :||' },
        { label: 'Pre', bars: '| 1 2-7 | 4 5 :||' },
        { label: 'C', bars: '| 1 | % | 4 | 5 |' },
        { label: 'C2', bars: '| 1 | 1 2-7 1/3 | 4 | 5 |' },
        { label: 'Vamp', bars: '| 1 | % | 4 | 5 |' },
      ],
      form: ['I', 'V', 'Pre', 'C', 'V', 'Pre', 'C2', 'Solo: V / Pre / C', 'V', 'Pre', 'C2', 'Vamp'],
    },
    {
      title: "Cruisin'",
      artist: 'Smokey Robinson',
      key: 'E',
      cut: true,
      sections: [
        { label: 'I', bars: '| 1 | % :||', note: 'lick' },
        { label: 'V', bars: '| 1 6-7 | 2-7 | 1 6-7 | 2-7 :||' },
        { label: 'C', bars: '| 1 | 4 | b7 57 | 1 :||' },
      ],
      form: ['I', 'V', 'V', 'C', 'Repeat from top', 'Solo', 'C'],
    },
    { title: 'Easy', artist: 'Commodores', key: 'G', sections: [{ label: 'V' }, { label: 'C' }, { label: 'B' }], form: ['V', 'C', 'V', 'C', 'B', 'C'] },
    {
      title: 'Lovely Day',
      artist: 'Bill Withers',
      key: 'E',
      sections: [
        { label: 'I', bars: '| 1Δ | 6-7 | 4Δ | b6Δ b7° :||' },
        { label: 'V', bars: '| 1Δ | 6-7 | 4Δ | b6Δ b7° :||' },
        { label: 'Pre', bars: '| 17sus4 | 27sus4 | 4-7 | 5-7 :||' },
        { label: 'C', bars: '| 1Δ | 6-7 | 4Δ | b6Δ b7° :||' },
      ],
      form: ['I', 'V', 'C', 'V', 'C', 'Pre', 'C'],
    },
    {
      title: "Ain't No Sunshine",
      artist: 'Bill Withers',
      key: 'C',
      sections: [
        { label: 'I', note: 'Gtr improv' },
        { label: 'A', bars: '| 6-7 | % | % | % | 3-7 | 2-7 | 6-7 | % |' },
        { label: 'B', bars: '| 6-7 :||', note: '"I know, I know…"' },
      ],
      form: ['I', 'A', 'A', 'B', 'A', 'Solo (A)', 'A', 'Out'],
    },
    {
      title: 'Heard It Through the Grapevine',
      artist: 'Marvin Gaye',
      key: 'Cm',
      sections: [
        { label: 'I', bars: '| 1- :||', note: 'riff' },
        { label: 'V', bars: '| 1- | % | 57 | 47 :||' },
        { label: 'Pre', bars: '| 6- | 47 | 17 | 47 |' },
        { label: 'C', bars: '| 17 47 17 | 17 | 47 | % :||' },
      ],
      form: ['I', 'V', 'Pre', 'C', 'V', 'Pre', 'C', 'V', 'C'],
    },
    {
      title: 'Respect',
      artist: 'Aretha Franklin',
      key: 'C',
      sections: [
        { label: 'I', bars: '| 17 | 47 | 17 | 47 |' },
        { label: 'V', bars: '| 57 | 47 | 57 | 47 | 57 | 47 |' },
        { label: 'C', bars: '| 17 | 47 | 17 | 47 |' },
      ],
      form: ['I', 'V', 'C', 'V', 'C', 'V', 'C', 'V'],
    },
    {
      title: 'I Feel Good',
      artist: 'James Brown',
      key: 'C',
      sections: [{ label: 'Form', bars: '| 1 | % | % | % | 4 | % | 1 | % | 5 | 4 | 1 | 57(#9) |' }],
      form: ['Form (12-bar)'],
    },
    {
      title: 'Stand by Me',
      artist: 'Ben E. King',
      key: 'Ab',
      sections: [{ label: 'Form', bars: '| 1 | 6- | 4 5 | 1 |' }],
      form: ['2x classic', '2x jazz walk', 'End: free flow'],
    },
    {
      title: 'Tennessee Whiskey',
      artist: 'Chris Stapleton',
      key: 'A',
      cut: true,
      sections: [{ label: 'Form', bars: '| 1 | % | 2-7 | % | 4Δ 3-7 | 2-7 57 | 1 | % |' }],
    },
    {
      title: 'Wildflowers and Wine',
      key: 'G',
      cut: true,
      sections: [{ label: 'A', bars: '| 17 | % | 37 | % | 4Δ | % | b67 | 57 | 17 67 | 2-7 57 | 1 4/1 | 17 57 |' }],
      form: ['A', 'A', 'B'],
    },
    { title: 'Really Love', artist: "D'Angelo", key: 'G', cut: true, sections: [] },
    {
      title: 'Ooo Baby Baby',
      artist: 'Smokey Robinson',
      key: 'F',
      cut: true,
      sections: [
        { label: 'I', bars: '| 3-7 | 511 | 3-7 | 511 |' },
        { label: 'V', bars: '| 1Δ | 2-7 | 3-7 | 2-7 |' },
        { label: 'Pre', bars: '| 57 | % | % |' },
        { label: 'C', bars: '| 1Δ | 2-7 | 1Δ | 2-7 |' },
      ],
      form: ['I', 'V', 'Pre', 'C', 'V', 'Pre', 'C'],
    },
    { title: 'Lenny', artist: 'Stevie Ray Vaughan', key: 'E', sections: [], notes: 'Instrumental.' },
    {
      title: "Let's Get It On",
      artist: 'Marvin Gaye',
      key: 'C',
      cut: true,
      sections: [
        { label: 'I', bars: '| 1 1/3 | 4 5 :||' },
        { label: 'V', bars: '| 1 1/3 | 4 5 | 1 1/3 | 4 5 :||', repeat: 2 },
        { label: 'Bridge', bars: '| 4 | % | 1 1/3 | 4 5 | 4 | % | 2-7 | 57 |', note: 'first four bars 3x' },
        { label: 'Solo', bars: '| 1 1/3 | 4 5 :||' },
      ],
      form: ['I', 'V', 'C', 'V', 'V', 'Bridge', 'C', 'Solo', 'B', 'C'],
    },
    {
      title: 'At Last',
      artist: 'Etta James',
      key: 'F',
      sections: [
        { label: 'A', bars: '||: 1Δ | 6-7 | 2-7 | 57 | 1Δ | 6-7 | 2-7 | 57 :||' },
        { label: 'B', bars: '| 2-7 | 57 | 1Δ | % | 77 | 17 77 | 3-7 | % | 6-7 | 27 | 5Δ | 5#° | 6-7 | 2-7 | 57 | % |' },
      ],
      form: ['I (A)', 'A', 'B', 'A'],
    },
    { title: 'Soothe Me', artist: 'Sam & Dave', key: 'Ab', cut: true, sections: [{ label: 'A' }, { label: 'B' }], form: ['A', 'A', 'B', 'A', 'B', 'A'] },
    {
      title: 'The Way You Make Me Feel',
      artist: 'Michael Jackson',
      key: 'G',
      cut: true,
      sections: [
        { label: 'I', bars: '| 1 b7 1 | 1sus4 :||' },
        { label: 'V', bars: '| 1 b7 | % | % | % :|| 4 b3 | % | % | 4 5 || 1 b7 | % | % | % ||' },
        { label: 'C', bars: '| 1 b7 | % | % | % :||' },
        { label: 'Solo', bars: '| 1 b7 | % | % | % :||' },
        { label: 'V3', bars: '| 4 b3 | % | % | 4 5 || 1 b7 | % | % | % ||' },
      ],
      form: ['I', 'V', 'C', 'V', 'C', 'Solo', 'V3', 'C → Out'],
    },
    {
      title: 'All the Way',
      key: 'B',
      cut: true,
      sections: [
        { label: 'Space', note: 'key only' },
        { label: 'V', bars: '| 2-9(11) | 3-7 | 2-7 | b6Δ b7° :||', note: '2x, light groove' },
        { label: 'C/PC', bars: '| 1Δ | 3-7 | 2-7 | b6Δ b7° :||', note: '1st time open' },
      ],
      form: ['Space', 'V', 'C/PC', 'Post-chorus', 'V2', 'C', 'PC', 'Solo', 'Out'],
    },
    { title: 'Stormy Monday', artist: 'T-Bone Walker', key: 'G', sections: [] },
    { title: 'Route 66', artist: 'Nat King Cole', key: 'G', sections: [] },
    { title: 'Fly Me to the Moon', artist: 'Frank Sinatra', key: 'C', sections: [] },
    { title: 'Summertime', artist: 'George Gershwin', key: 'G', sections: [] },
    { title: 'Sunny', artist: 'Bobby Hebb', key: 'Am', sections: [{ label: 'A' }, { label: 'B' }], form: ['A', 'B', 'A', 'B', 'A', 'B', 'A', 'B', 'Top', 'Tag'] },
    {
      title: 'You Are the Sunshine of My Life',
      artist: 'Stevie Wonder',
      key: 'C',
      sections: [
        { label: 'A', bars: '| CΔ | F69 | E-7 | A7b9 | D-7 | G7 | CΔ | D-7 G7sus4 :||' },
        { label: 'B', bars: '| CΔ | D-7 G7 | CΔ | D-7 G7 | CΔ | D-7 G7 | Bø | E7(alt) | AΔ | B-7 E7 | A- A-Δ | A-7 | D7 | % | D-7 | G7 |' },
      ],
      form: ['A', 'A', 'B', 'A'],
    },
    { title: 'Dancing in the Moonlight', artist: 'King Harvest', key: 'Eb', sections: [{ label: 'V' }, { label: 'C' }, { label: 'Interlude' }, { label: 'Solo' }], form: ['V', 'C', 'Interlude', 'V', 'C', 'Solo', 'V', 'C', 'V', 'C'] },
    { title: "Don't Know Why", artist: 'Norah Jones', key: 'Bb', sections: [{ label: 'A' }, { label: 'B' }, { label: 'Tag' }], form: ['A', 'A', 'B', 'A', 'B', 'A', 'Tag'] },
    { title: 'La Vie en Rose', artist: 'Édith Piaf', key: 'G', sections: [], notes: 'Instrumental.' },
    { title: 'People Get Ready', artist: 'Curtis Mayfield', key: 'A', sections: [] },
    { title: 'Three Little Birds', artist: 'Bob Marley', key: 'Eb', sections: [] },
  ],
}
