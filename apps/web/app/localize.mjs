import messages from './marketplace.json' with { type: 'json' };

const places = new Map(Object.entries({
  Alambagh:'आलमबाग', Aliganj:'अलीगंज', Aminabad:'अमीनाबाद', Ataria:'अटरिया',
  'Bakshi Ka Talab':'बख्शी का तालाब', Barabanki:'बाराबंकी', Bilgram:'बिलग्राम',
  Biswan:'बिसवां', Charbagh:'चारबाग', Chinhat:'चिनहट', Chowk:'चौक', Dewa:'देवा',
  Fatehpur:'फतेहपुर', 'Gomti Nagar':'गोमती नगर', Haidergarh:'हैदरगढ़', Hardoi:'हरदोई',
  'Hardoi City':'हरदोई शहर', Hargaon:'हरगांव', Hazratganj:'हज़रतगंज',
  'Indira Nagar':'इंदिरा नगर', Jankipuram:'जानकीपुरम', Kakori:'काकोरी',
  Kamalapur:'कमलापुर', Khairabad:'खैराबाद', Laharpur:'लहरपुर', Lucknow:'लखनऊ',
  Machhrehta:'मछरेहटा', Mahanagar:'महानगर', Mahmoodabad:'महमूदाबाद', Maholi:'महोली',
  Malihabad:'मलिहाबाद', Mallawan:'मल्लावां', Misrikh:'मिश्रिख', Mohanlalganj:'मोहनलालगंज',
  Naimisharanya:'नैमिषारण्य', Nawabganj:'नवाबगंज', Pisawan:'पिसावां',
  Rajajipuram:'राजाजीपुरम', Ramnagar:'रामनगर', Zaidpur:'ज़ैदपुर', Sidhauli:'सिधौली',
  'Sitapur City':'सीतापुर शहर', Sitapur:'सीतापुर', Tambaur:'तंबौर',
  'Uttar Pradesh':'उत्तर प्रदेश', India:'भारत',
}));

function place(value) {
  return value.replace(/^[^(),]+?(?=\s*\(|$)/, name => places.get(name) ?? name);
}

export function localize(text, language) {
  if (language === 'en' || typeof text !== 'string') return text;
  const [head, suffix] = text.split(/( · | — | Serving | Location: )/, 2);
  const translated = messages[head]?.[language];
  if (!translated) return place(text);
  if (!suffix) return translated;
  const tail = text.slice(head.length + suffix.length);
  if (suffix === ' · ' || suffix === ' — ') return translated + suffix + place(tail);

  const service = tail.match(/^(.+?) \(Pin (\d+)\), (.+?) and nearby (.+?) areas\.$/);
  if (service) {
    const [, area, pin, nearby, city] = service.map(place);
    return translated + ' ' + area + ' (पिन ' + pin + '), ' + nearby +
      (language === 'hi' ? ' और ' + city + ' के आसपास सेवा उपलब्ध है।'
        : ' आणि ' + city + ' परिसरात सेवा उपलब्ध आहे.');
  }
  const job = tail.match(/^(.+?), (.+?) - (\d+)\.(?: Team of (\d+) needed\.)? Direct local work\.$/);
  if (!job) return translated + suffix + tail;
  const [, area, city, pin, team] = job;
  const address = place(area) + ', ' + place(city) + ' - ' + pin + '. ';
  return language === 'hi'
    ? translated + ' स्थान: ' + address + (team ? team + ' लोगों की ज़रूरत है। ' : '') + 'सीधा स्थानीय काम।'
    : translated + ' ठिकाण: ' + address + (team ? team + ' लोक आवश्यक आहेत. ' : '') + 'थेट स्थानिक काम.';
}

export function relativeTime(iso, language) {
  const minutes = Math.floor((Date.now() - Date.parse(iso)) / 60000);
  if (!Number.isFinite(minutes) || minutes < 0) return '';
  const locale = language + '-IN';
  const formatter = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
  if (minutes < 1) return formatter.format(0, 'second');
  if (minutes < 60) return formatter.format(-minutes, 'minute');
  if (minutes < 1440) return formatter.format(-Math.floor(minutes / 60), 'hour');
  const days = Math.floor(minutes / 1440);
  if (days < 7) return formatter.format(-days, 'day');
  if (days < 30) return formatter.format(-Math.floor(days / 7), 'week');
  return new Date(iso).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' });
}
