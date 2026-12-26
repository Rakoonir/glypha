export type GlyphCharacter = { char: string; name: string; code: string; category: string; keywords?: string[] };
const groups: Record<string, Array<[string,string,string[]?]>> = {
  'Beliebt': [['©','Copyright',['copyright','recht']],['®','Registered',['registered','marke']],['™','Trademark',['trademark','marke']],['€','Euro',['euro','währung']],['§','Paragraph',['paragraph','recht']],['°','Grad',['grad','temperatur']],['…','Auslassungspunkte',['ellipsis','punkte']],['—','Geviertstrich',['strich','gedankenstrich']],['•','Aufzählungspunkt',['bullet','liste']],['✓','Häkchen',['check','richtig']],['✕','Kreuz',['x','falsch']],['♥','Herz',['heart','liebe']],['★','Stern',['star','bewertung']],['∞','Unendlich',['infinity','mathe']]],
  'Pfeile': [['←','Pfeil links',['left']],['↑','Pfeil oben',['up']],['→','Pfeil rechts',['right']],['↓','Pfeil unten',['down']],['↔','Pfeil links-rechts',['horizontal']],['↕','Pfeil oben-unten',['vertikal']],['↖','Pfeil links oben'],['↗','Pfeil rechts oben'],['↘','Pfeil rechts unten'],['↙','Pfeil links unten'],['⇒','Doppelpfeil rechts'],['⇔','Doppelpfeil links-rechts'],['➜','Pfeil fett'],['➤','Pfeilspitze']],
  'Mathematik': [['±','Plusminus'],['×','Malzeichen'],['÷','Geteilt'],['≠','Ungleich'],['≈','Ungefähr gleich'],['≤','Kleiner gleich'],['≥','Größer gleich'],['√','Wurzel'],['∑','Summe'],['∏','Produkt'],['∫','Integral'],['∆','Delta'],['π','Pi'],['µ','Mikro'],['∞','Unendlich'],['∴','Daher']],
  'Währung': [['€','Euro'],['$','Dollar'],['£','Pfund'],['¥','Yen'],['₹','Indische Rupie'],['₽','Rubel'],['₩','Won'],['¢','Cent'],['₿','Bitcoin'],['₺','Türkische Lira']],
  'Satzzeichen': [['¡','Umgekehrtes Ausrufezeichen'],['¿','Umgekehrtes Fragezeichen'],['«','Guillemets links'],['»','Guillemets rechts'],['„','Anführungszeichen unten'],['“','Anführungszeichen oben'],['”','Anführungszeichen rechts'],['‚','Einfaches Anführungszeichen unten'],['–','Halbgeviertstrich'],['—','Geviertstrich'],['…','Auslassungspunkte'],['·','Mittelpunkt']],
  'Geometrie': [['■','Quadrat gefüllt'],['□','Quadrat leer'],['▪','Kleines Quadrat'],['●','Kreis gefüllt'],['○','Kreis leer'],['◉','Kreis mit Punkt'],['◆','Raute gefüllt'],['◇','Raute leer'],['▲','Dreieck oben'],['△','Dreieck oben leer'],['▼','Dreieck unten'],['◀','Dreieck links'],['▶','Dreieck rechts']],
  'Sterne & Herzen': [['★','Stern gefüllt'],['☆','Stern leer'],['✦','Vierstern'],['✧','Vierstern leer'],['✩','Stern konturiert'],['♥','Herz gefüllt'],['♡','Herz leer'],['❤','Herz schwer'],['❥','Herz gedreht'],['❣','Herz-Ausrufezeichen']],
  'Griechisch': [['α','Alpha'],['β','Beta'],['γ','Gamma'],['δ','Delta'],['ε','Epsilon'],['ζ','Zeta'],['η','Eta'],['θ','Theta'],['λ','Lambda'],['μ','My'],['π','Pi'],['σ','Sigma'],['φ','Phi'],['ω','Omega'],['Ω','Omega groß']]
};
export const categories = Object.keys(groups);
export const characters: GlyphCharacter[] = Object.entries(groups).flatMap(([category, items]) => items.map(([char,name,keywords]) => ({char,name,category,keywords,code:'U+'+char.codePointAt(0)!.toString(16).toUpperCase().padStart(4,'0')})));
const emojiGroups: Record<string, Array<[string, string, string[]?]>> = {
  'Smileys & Emotion': [
    ['😀', 'Grinsendes Gesicht', ['grinsen', 'smiley']], ['😂', 'Lachend mit Freudentränen', ['lachen']],
    ['🥹', 'Gerührtes Gesicht', ['tränen']], ['😊', 'Lächelndes Gesicht', ['lächeln']],
    ['😍', 'Gesicht mit Herzaugen', ['liebe']], ['🥰', 'Lächelndes Gesicht mit Herzen', ['liebe']],
    ['😎', 'Gesicht mit Sonnenbrille', ['cool']], ['🤔', 'Nachdenkendes Gesicht', ['denken']],
    ['😭', 'Weinendes Gesicht', ['weinen']], ['😴', 'Schlafendes Gesicht', ['schlafen']],
    ['🤯', 'Explodierender Kopf', ['überrascht']], ['🥳', 'Feierndes Gesicht', ['party']],
    ['😡', 'Wütendes Gesicht', ['wut']], ['🤩', 'Beeindrucktes Gesicht', ['star']]
  ],
  'People & Body': [
    ['👋', 'Winkende Hand', ['hallo']], ['👍', 'Daumen hoch', ['gut']], ['👎', 'Daumen runter', ['schlecht']],
    ['👏', 'Klatschende Hände', ['applaus']], ['🙏', 'Zusammengelegte Hände', ['danke']],
    ['💪', 'Angespannter Bizeps', ['kraft']], ['🫶', 'Herzhände', ['liebe']],
    ['👨‍👩‍👧‍👦', 'Familie', ['menschen']], ['🧑‍💻', 'Technologe', ['computer']]
  ],
  'Animals & Nature': [
    ['🐶', 'Hundegesicht', ['hund']], ['🐱', 'Katzengesicht', ['katze']], ['🦊', 'Fuchs', ['tier']],
    ['🐼', 'Panda', ['tier']], ['🦄', 'Einhorn', ['tier']], ['🐝', 'Honigbiene', ['insekt']],
    ['🦋', 'Schmetterling', ['insekt']], ['🌻', 'Sonnenblume', ['blume']],
    ['🌈', 'Regenbogen', ['wetter']], ['🔥', 'Feuer', ['flamme']]
  ],
  'Food & Drink': [
    ['🍎', 'Roter Apfel', ['obst']], ['🍕', 'Pizza', ['essen']], ['🍰', 'Kuchen', ['dessert']],
    ['☕', 'Heißgetränk', ['kaffee']], ['🍺', 'Bierkrug', ['getränk']],
    ['🥑', 'Avocado', ['essen']], ['🍣', 'Sushi', ['essen']], ['🍩', 'Donut', ['dessert']]
  ],
  'Travel & Places': [
    ['🚗', 'Auto', ['verkehr']], ['🚀', 'Rakete', ['raumfahrt']], ['✈️', 'Flugzeug', ['reise']],
    ['🚲', 'Fahrrad', ['verkehr']], ['🏠', 'Haus', ['gebäude']], ['🏖️', 'Strand mit Sonnenschirm', ['urlaub']],
    ['🌍', 'Globus Europa-Afrika', ['welt']], ['🚆', 'Zug', ['verkehr']]
  ],
  Activities: [
    ['⚽', 'Fußball', ['sport']], ['🏀', 'Basketball', ['sport']], ['🎨', 'Künstlerpalette', ['kunst']],
    ['🎮', 'Videospiel', ['spiel']], ['🎸', 'Gitarre', ['musik']], ['🏆', 'Pokal', ['sieg']],
    ['🎉', 'Konfettikanone', ['party']], ['♟️', 'Schachfigur', ['spiel']]
  ],
  Objects: [
    ['💡', 'Glühbirne', ['idee']], ['📚', 'Bücher', ['lesen']], ['⌚', 'Armbanduhr', ['zeit']],
    ['📱', 'Mobiltelefon', ['telefon']], ['💻', 'Laptop', ['computer']], ['🔑', 'Schlüssel', ['öffnung']],
    ['🎁', 'Geschenk', ['feier']], ['🧭', 'Kompass', ['navigation']]
  ],
  Symbols: [
    ['❤️', 'Rotes Herz', ['liebe']], ['💔', 'Gebrochenes Herz', ['liebe']],
    ['✅', 'Häkchen', ['richtig']], ['❌', 'Kreuz', ['falsch']], ['♻️', 'Recycling-Symbol', ['umwelt']],
    ['⭐', 'Stern', ['bewertung']], ['⚠️', 'Warnzeichen', ['warnung']], ['💯', 'Hundert Punkte', ['perfekt']]
  ],
  Flags: [
    ['🏁', 'Zielflagge', ['rennen']], ['🚩', 'Dreieckige Flagge', ['flagge']],
    ['🏳️', 'Weiße Flagge', ['flagge']], ['🏴', 'Schwarze Flagge', ['flagge']],
    ['🇩🇪', 'Flagge Deutschland', ['deutschland']], ['🇺🇸', 'Flagge Vereinigte Staaten', ['usa']],
    ['🇬🇧', 'Flagge Vereinigtes Königreich', ['uk']], ['🇯🇵', 'Flagge Japan', ['japan']]
  ]
};
export const emojiCategories = Object.keys(emojiGroups);
export const emojiCharacters: GlyphCharacter[] = Object.entries(emojiGroups).flatMap(
  ([category, items]) =>
    items.map(([char, name, keywords]) => ({
      char,
      name,
      category,
      keywords,
      code: Array.from(char)
        .map((part) => `U+${part.codePointAt(0)!.toString(16).toUpperCase()}`)
        .join(" "),
    })),
);
export function searchCharacters(query: string, category: string) {
  const q = query.trim().toLocaleLowerCase();
  return characters.filter(x => (category === 'Alle Zeichen' || x.category === category) && (!q || x.char.toLocaleLowerCase().includes(q) || x.name.toLocaleLowerCase().includes(q) || x.code.toLowerCase().includes(q) || x.keywords?.some(k => k.includes(q))));
}
