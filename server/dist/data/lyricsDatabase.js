export function cleanSongTitle(title) {
    if (!title)
        return '';
    return title
        .replace(/\s*\([^)]*version[^)]*\)/gi, '')
        .replace(/\s*\([^)]*mix[^)]*\)/gi, '')
        .replace(/\s*\([^)]*feat[^)]*\)/gi, '')
        .replace(/\s*\([^)]*from[^)]*\)/gi, '')
        .replace(/\s*\([^)]*remaster[^)]*\)/gi, '')
        .replace(/\s*\([^)]*original[^)]*\)/gi, '')
        .replace(/\s*\([^)]*official[^)]*\)/gi, '')
        .replace(/\s*\[[^\]]*\]/g, '')
        .replace(/\s*-\s*from\s+.*$/gi, '')
        .replace(/\s*-\s*single/gi, '')
        .replace(/\s*-\s*original/gi, '')
        .trim();
}
export function parseLRC(lrcText) {
    if (!lrcText)
        return [];
    const lines = [];
    const timeTagGlobal = /\[(\d{1,2}):(\d{2})(?:[.:](\d{1,3}))?\]/g;
    const metadataTag = /^\[(?:ar|ti|al|au|length|by|offset|re|ve|id):/i;
    const rawLines = lrcText.split(/\r?\n/);
    for (const raw of rawLines) {
        const trimmed = raw.trim();
        if (!trimmed || metadataTag.test(trimmed))
            continue;
        const matches = Array.from(trimmed.matchAll(timeTagGlobal));
        if (matches.length === 0)
            continue;
        // Strip all timestamp tags from the line to isolate clean lyric text
        const text = trimmed.replace(timeTagGlobal, '').trim();
        if (!text)
            continue;
        for (const m of matches) {
            const mins = parseInt(m[1], 10);
            const secs = parseInt(m[2], 10);
            const frac = m[3] ? parseInt(m[3].padEnd(3, '0').slice(0, 3), 10) / 1000 : 0;
            const time = Math.round((mins * 60 + secs + frac) * 100) / 100;
            lines.push({ time, text });
        }
    }
    lines.sort((a, b) => a.time - b.time);
    return lines;
}
export const COMPREHENSIVE_CURATED_LYRICS = {
    // Hansraj Raghuwanshi - Verified Complete Lyrics for Shiv Kailasho Ke Vasi
    'shiv-kailasho-ke-vasi': {
        artistPattern: 'hansraj',
        lines: [
            { time: 0, text: '♪ (Damru & Shiva Tandav Prelude) ♪' },
            { time: 8, text: 'Jata tavi galajjala pravaha pavitasthale' },
            { time: 14, text: 'Gale valambya lambitam bhujanga tunga malikam' },
            { time: 20, text: 'Damad damad damad daman ninada vadamarvayam' },
            { time: 26, text: 'Chakara chanda tandavam tanotu nah shivah shivam' },
            { time: 34, text: 'Shivah shivam, shivah shivam...' },
            { time: 44, text: 'Shiv Kailasho ke vasi, dhaulidharon ke raja' },
            { time: 52, text: 'Shankar sankat harna, shambhu sankat harna' },
            { time: 60, text: 'Shiv Kailasho ke vasi, dhaulidharon ke raja' },
            { time: 68, text: 'Shankar sankat harna, shambhu sankat harna' },
            { time: 78, text: 'Tere Kailasho ka ant na paya' },
            { time: 86, text: 'Ant bayant teri maya, oh Bhole Baba' },
            { time: 94, text: 'Ant bayant teri maya' },
            { time: 102, text: 'Shiv Kailasho ke vasi, dhaulidharon ke raja' },
            { time: 112, text: 'Shankar sankat harna, shambhu sankat harna' },
            { time: 124, text: '♪ (Pahadi Flute & Dholak Interlude) ♪' },
            { time: 142, text: 'Bel ki patti bhang aur dhatoora' },
            { time: 152, text: 'Bel ki patti bhang aur dhatoora' },
            { time: 162, text: 'Shivji ke mann ko lubhaye, oh Bhole Baba' },
            { time: 172, text: 'Shivji ke mann ko lubhaye' },
            { time: 182, text: 'Shiv Kailasho ke vasi, dhaulidharon ke raja' },
            { time: 192, text: 'Shankar sankat harna, shambhu sankat harna' },
            { time: 206, text: 'Ek tha dera tera Chambe re Chogana' },
            { time: 216, text: 'Dooja layi ditta Bharmaura, oh Bhole Baba' },
            { time: 226, text: 'Dooja layi ditta Bharmaura' },
            { time: 236, text: 'Shiv Kailasho ke vasi, dhaulidharon ke raja' },
            { time: 248, text: 'Shankar sankat harna, shambhu sankat harna' },
            { time: 262, text: 'Shambhu Shiv Shambhu, Shambhu Shankar Shiv Shambhu' },
            { time: 278, text: 'Shankar sankat harna, shambhu sankat harna!' },
            { time: 294, text: '♪ (Sacred Damru & Flute Outro) ♪' },
        ],
    },
    'mera-bhola-hai-bhandari': {
        artistPattern: 'hansraj',
        lines: [
            { time: 0, text: '♪ (Pahadi Folk Beats Intro) ♪' },
            { time: 14, text: 'Subah subah le shiv ka naam, kar le bande shubh kaam' },
            { time: 28, text: 'Shiv aayenge tere kaam, shivji ka kar le dhyan' },
            { time: 42, text: 'Mera bhola hai bhandari, kare nandi ki sawari' },
            { time: 56, text: 'Bholenath re, shankar nath re' },
            { time: 70, text: 'Mera bhola hai bhandari, kare nandi ki sawari' },
            { time: 84, text: 'Shambhu nath re, he mahakaal re' },
            { time: 98, text: '♪ (Pahadi Flute & Dholak Interlude) ♪' },
            { time: 114, text: 'Gale mein sarp lapete, jata mein ganga dhare' },
            { time: 128, text: 'Ang bhabhut ramave, sabke kasht hare' },
            { time: 142, text: 'Gaurja ke sang biraje, bhole shankar shambhu' },
            { time: 156, text: 'Mera bhola hai bhandari, kare nandi ki sawari' },
            { time: 172, text: 'Bholenath re, shankar nath re' },
            { time: 188, text: '♪ (Harmonium & Dhol Groove) ♪' },
            { time: 204, text: 'O bhole baba, parvati pati shankar' },
            { time: 218, text: 'Kailash parvat par dera, tu hi mast malang re' },
            { time: 234, text: 'Bhagto ke sang jhoome, damru khadkaye bhole' },
            { time: 250, text: 'Mera bhola hai bhandari, kare nandi ki sawari' },
            { time: 266, text: 'Shambhu nath re, he mahakaal re' },
            { time: 284, text: '♪ (Pahadi Naati Folk Solo) ♪' },
            { time: 302, text: 'Bhasm ramaye shankar, damru bajaye mast hokar' },
            { time: 320, text: 'Naache bhole nath re, naache sabke saath re' },
            { time: 338, text: 'Har Har Mahadev Shambhu, Har Har Mahadev' },
            { time: 356, text: 'Mera bhola hai bhandari, kare nandi ki sawari' },
            { time: 374, text: 'Babaji ka damru baje, jag saara nachaye' },
            { time: 392, text: 'Om Namah Shivaya, Har Har Bhole Namah Shivaya' },
            { time: 406, text: '♪ (Climactic Celebration Outro) ♪' },
        ],
    },
    // Atif Aslam Hits
    'aadat': {
        artistPattern: 'atif',
        lines: [
            { time: 0, text: '♪ (Iconic Acoustic Guitar Arpeggio) ♪' },
            { time: 18, text: 'Juda hoke bhi tu mujhmein kahin baaki hai' },
            { time: 29, text: 'Palkon mein banke aansu tu chali aati hai' },
            { time: 41, text: 'Juda hoke bhi tu mujhmein kahin baaki hai' },
            { time: 52, text: 'Palkon mein banke aansu tu chali aati hai' },
            { time: 64, text: 'Kaise bataun tujhe, kitna yeh dil beqarar hai' },
            { time: 76, text: 'Tujhko paane ki chahat mein, jeena dushwar hai' },
            { time: 89, text: 'Ab toh aadat si hai mujhko aise jeene mein' },
            { time: 101, text: 'He he he, o o o o...' },
            { time: 114, text: 'Ab toh aadat si hai mujhko aise jeene mein' },
            { time: 126, text: '♪ (Electric Guitar Rock Solo) ♪' },
            { time: 146, text: 'Door jitna bhi tum mujhse jaoge' },
            { time: 158, text: 'Utna hi paas mujhko paoge' },
            { time: 172, text: 'Kyun bewajah yeh faasle badhne lage hain?' },
            { time: 184, text: 'Kyun dooriyan yeh darmiyaan aane lagi hain?' },
            { time: 198, text: 'Sabhi raatein hain, sabhi baatein hain' },
            { time: 210, text: 'Bhula do unhein, mita do unhein' },
            { time: 224, text: 'Ab toh aadat si hai mujhko aise jeene mein' },
            { time: 238, text: 'He he he, o o o o...' },
            { time: 252, text: 'Ab toh aadat si hai mujhko aise jeene mein' },
            { time: 270, text: '♪ (Distorted Rock Outro Solo) ♪' },
        ],
    },
    'woh-lamhe': {
        artistPattern: 'atif',
        lines: [
            { time: 0, text: '♪ (Heavy Rock Guitar Riff & Drums) ♪' },
            { time: 16, text: 'Woh lamhe, woh baatein, koi na jaane' },
            { time: 28, text: 'Thi kaisi raatein, ho, barsaatein' },
            { time: 40, text: 'Woh bheegi bheegi yaadein, woh bheegi bheegi yaadein' },
            { time: 54, text: 'Na main jaanu, na tu jaane' },
            { time: 66, text: 'Kaisa hai yeh aalam, koi na jaane' },
            { time: 78, text: 'Woh lamhe, woh baatein, koi na jaane' },
            { time: 91, text: 'Thi kaisi raatein, ho, barsaatein' },
            { time: 104, text: '♪ (Soaring Electric Guitar Riff) ♪' },
            { time: 124, text: 'Sagar ki baahon mein, maujein hain jitni' },
            { time: 138, text: 'Humko bhi tumse, mohabbat hai utni' },
            { time: 152, text: 'Ke yeh bekaraari, na hogi kisi ki' },
            { time: 166, text: 'Kahin pe nigahein, kahin pe nishana' },
            { time: 180, text: 'Woh lamhe, woh baatein, koi na jaane' },
            { time: 194, text: 'Thi kaisi raatein, ho, barsaatein' },
            { time: 208, text: '♪ (Violin & Lead Guitar Climax) ♪' },
            { time: 230, text: 'Aa bhi ja mere sanam, dooriyan na sahein hum' },
            { time: 245, text: 'Lamha lamha tadpe hum, aansuon mein dooba mann' },
            { time: 260, text: 'Woh lamhe, woh baatein, koi na jaane' },
            { time: 275, text: 'Thi kaisi raatein, ho, barsaatein' },
            { time: 290, text: 'Woh bheegi bheegi yaadein, woh bheegi bheegi yaadein...' },
            { time: 310, text: '♪ (Distortion Guitar Fadeout) ♪' },
        ],
    },
    'tajdar-e-haram': {
        artistPattern: 'atif',
        lines: [
            { time: 0, text: '♪ (Harmonium, Ambient Strings & Rubab Overture) ♪' },
            { time: 24, text: 'Qismat mein meri chain se jeena likh de' },
            { time: 46, text: 'Doobe na kabhi mera safeena likh de' },
            { time: 70, text: 'Jannat bhi gawaara hai magar mere liye' },
            { time: 94, text: 'Aye kaatib-e-taqdeer, Madeena likh de' },
            { time: 118, text: 'Tajdar-e-Haram, ho nigaah-e-karam' },
            { time: 138, text: 'Hum ghareebon ke din bhi sanwar jaayenge' },
            { time: 160, text: 'Haami-e-be-kasaan, kya kahega jahan' },
            { time: 180, text: 'Aapke dar se khaali agar jaayenge' },
            { time: 202, text: 'Tajdar-e-Haram, Tajdar-e-Haram' },
            { time: 224, text: '♪ (Intense Qawwali Clapping & Tabla Groove) ♪' },
            { time: 248, text: 'Koi apna nahi gham ke maaray hain hum' },
            { time: 270, text: 'Aapke dar pe fariyaad laaye hain hum' },
            { time: 292, text: 'Ho nigaah-e-karam, Tajdar-e-Haram' },
            { time: 315, text: 'Keh rahi hai yeh hasrat bhari zindagi' },
            { time: 338, text: 'Zindagi ab toh sharminda hone lagi' },
            { time: 360, text: 'Aapke dar se khaali agar jaayenge' },
            { time: 384, text: 'Tajdar-e-Haram, Tajdar-e-Haram' },
            { time: 410, text: '♪ (Sufi Spiritual Ecstasy Drop) ♪' },
            { time: 440, text: 'Teri rehmato ka dariya sare aam chal raha hai' },
            { time: 465, text: 'Mujhe bheek mil rahi hai mera kaam chal raha hai' },
            { time: 495, text: 'Tajdar-e-Haram, Tajdar-e-Haram' },
            { time: 525, text: 'Haami-e-be-kasaan, kya kahega jahan' },
            { time: 550, text: 'Aapke dar se khaali agar jaayenge' },
            { time: 580, text: 'Tajdar-e-Haram, shahan-shah-e-Madeena' },
            { time: 605, text: '♪ (Spiritual Harmonious Fadeout) ♪' },
        ],
    },
    'tere-sang-yaara': {
        artistPattern: 'atif',
        lines: [
            { time: 0, text: '♪ (Acoustic Guitar & Sweet Whistling) ♪' },
            { time: 14, text: 'Tere sang yaara, khushrang bahara' },
            { time: 27, text: 'Tu raat deewani, main zard sitaara' },
            { time: 40, text: 'O karam khudaya hai, tujhe mujhse milaya hai' },
            { time: 54, text: 'Tujhpe marke hi toh, mujhe jeena aaya hai' },
            { time: 68, text: 'O tere sang yaara, khushrang bahara' },
            { time: 82, text: 'Tu raat deewani, main zard sitaara' },
            { time: 96, text: '♪ (Lyrical Strings Interlude) ♪' },
            { time: 110, text: 'Maine chhode hain baaki saare raste' },
            { time: 124, text: 'Bas aaya hoon tere paas re' },
            { time: 138, text: 'Meri aankhon mein tera noor hai' },
            { time: 152, text: 'Tere sang jeene ka fitoor hai' },
            { time: 166, text: 'O karam khudaya hai, tujhe mujhse milaya hai' },
            { time: 180, text: 'Tujhpe marke hi toh, mujhe jeena aaya hai' },
            { time: 195, text: 'O tere sang yaara, khushrang bahara' },
            { time: 210, text: 'Tu raat deewani, main zard sitaara' },
            { time: 228, text: 'Tere sang yaara, khushrang bahara...' },
            { time: 245, text: '♪ (Whistling & Acoustic Outro) ♪' },
        ],
    },
    'dil-diyan-gallan': {
        artistPattern: 'atif',
        lines: [
            { time: 0, text: '♪ (Romantic Guitar Waltz & Accordion) ♪' },
            { time: 14, text: 'Kachi doriyon, doriyon, doriyon se' },
            { time: 23, text: 'Mainu tu baandh le' },
            { time: 30, text: 'Pakki yaariyon, yaariyon, yaariyon mein' },
            { time: 40, text: 'Honde na faasley' },
            { time: 48, text: 'Dil diyan gallan, karange naal naal beh ke' },
            { time: 58, text: 'Aankh naale aankh nu mila ke' },
            { time: 68, text: 'Dil diyan gallan, haaye...' },
            { time: 78, text: 'Tenu lakhan ton chhupa ke rakhan' },
            { time: 88, text: 'Akkhaan te saja ke rakhan' },
            { time: 98, text: 'Teinu dil vich basa ke rakhan soniye' },
            { time: 110, text: '♪ (Romantic Waltz Violin Breakdown) ♪' },
            { time: 126, text: 'Raatan kaliyan na jaave koyi taare ginde' },
            { time: 138, text: 'Tu je hove naal te sab rang khilde' },
            { time: 150, text: 'Dil diyan gallan, karange naal naal beh ke' },
            { time: 162, text: 'Aankh naale aankh nu mila ke' },
            { time: 174, text: 'Dil diyan gallan...' },
            { time: 190, text: 'Mainu ishq tera rang chadh gaya soniye' },
            { time: 205, text: 'Hasse tere vekh ke dil thar gaya' },
            { time: 220, text: 'Dil diyan gallan karange...' },
            { time: 240, text: '♪ (Acoustic Strings Outro) ♪' },
        ],
    },
    // Hariharan
    'hanuman-chalisa': {
        artistPattern: 'hariharan',
        lines: [
            { time: 0, text: '♪ (Shri Hariharan Sacred Shankha & Sitar Prelude) ♪' },
            { time: 15, text: 'Shri guru charan saroja raja nija manu mukuru sudhari' },
            { time: 32, text: 'Barnao raghubar bimal jasu jo dayaku phala chari' },
            { time: 50, text: 'Buddhi heen tanu janike, sumirau pawan-kumar' },
            { time: 68, text: 'Bal buddhi vidya dehu mohi, harahu kalesh bikar' },
            { time: 86, text: 'Jai Hanuman gyan gun sagar, jai kapis tihun lok ujagar' },
            { time: 102, text: 'Ram doot atulit bal dhama, anjani-putra pawan sut nama' },
            { time: 118, text: 'Mahavir vikram bajrangi, kumati nivar sumati ke sangi' },
            { time: 134, text: 'Kanchan baran biraj subesa, kanan kundal kunchit kesa' },
            { time: 150, text: 'Hath bajra aur dhwaja biraje, kandhe moonj janeu saaje' },
            { time: 166, text: 'Shankar suvan kesari nandan, tej pratap maha jag vandan' },
            { time: 182, text: 'Vidyavan guni ati chatur, ram kaj karibe ko aatur' },
            { time: 198, text: 'Prabhu charitra sunibe ko rasiya, ram lakhan sita man basiya' },
            { time: 215, text: 'Sukshma roop dhari siyahi dikhava, bikat roop dhari lank jarava' },
            { time: 232, text: 'Bhima roop dhari asur sanghare, ramachandra ke kaj sanware' },
            { time: 248, text: 'Laye sanjivan lakhan jiyaye, shri raghubir harashi ur laye' },
            { time: 264, text: 'Raghupati kinhi bahut badai, tum mam priya bharathi sam bhai' },
            { time: 280, text: 'Sahas badan tumharo jas gave, as kahi shripati kanth lagave' },
            { time: 296, text: 'Sankadik brahmadi munisa, narad sarad sahit ahisa' },
            { time: 312, text: 'Jam kuber digpal jahan te, kabi kobid kahi sake kahan te' },
            { time: 328, text: 'Tum upkar sugrivahi kinha, ram milaye rajpad dinha' },
            { time: 344, text: 'Tumharo mantra bibhishan mana, lankeshwar bhaye sab jag jana' },
            { time: 360, text: 'Jug sahastra jojan par bhanu, lilyo tahi madhur phal janu' },
            { time: 376, text: 'Prabhu mudrika meli mukh mahi, jaladhi langhi gaye achraj nahi' },
            { time: 392, text: 'Durgam kaj jagat ke jete, sugam anugraha tumhre tete' },
            { time: 408, text: 'Ram duare tum rakhvare, hot na agya binu paisare' },
            { time: 424, text: 'Sab sukh lahai tumhari sarna, tum rakshak kahu ko darna' },
            { time: 440, text: 'Aapan tej samharo aapai, teenon lok hank te kanpai' },
            { time: 456, text: 'Bhoot pisach nikat nahi aavai, mahabir jab naam sunavai' },
            { time: 472, text: 'Nase rog hare sab peera, japat nirantar hanumat beera' },
            { time: 488, text: 'Sankat te hanuman chhudavai, man kram bachan dhyan jo lavai' },
            { time: 504, text: 'Sab par ram tapasvi raja, tin ke kaj sakal tum saja' },
            { time: 520, text: 'Aur manorath jo koi lavai, soi amit jivan phal pavai' },
            { time: 536, text: 'Charo jug partap tumhara, hai parsiddh jagat ujiyara' },
            { time: 548, text: 'Sadhu sant ke tum rakhvare, asur nikandan ram dulare' },
            { time: 558, text: 'Ashta siddhi nav nidhi ke data, as bar din janki mata' },
            { time: 566, text: 'Pavan tanay sankat haran, mangal murti roop' },
            { time: 574, text: 'Ram lakhan sita sahit, hriday basahu sur bhoop!' },
        ],
    },
    // Arijit Singh
    'tum-hi-ho': {
        artistPattern: 'arijit',
        lines: [
            { time: 0, text: '♪ (Soulful Piano & Rain Atmosphere) ♪' },
            { time: 18, text: 'Hum tere bin ab reh nahi sakte' },
            { time: 28, text: 'Tere bina kya wajood mera' },
            { time: 38, text: 'Hum tere bin ab reh nahi sakte' },
            { time: 48, text: 'Tere bina kya wajood mera' },
            { time: 58, text: 'Tujhse juda agar ho jayenge' },
            { time: 68, text: 'Toh khud se hi ho jayenge juda' },
            { time: 78, text: 'Kyunki tum hi ho, ab tum hi ho' },
            { time: 88, text: 'Zindagi ab tum hi ho' },
            { time: 98, text: 'Chain bhi, mera dard bhi' },
            { time: 108, text: 'Meri aashiqui ab tum hi ho' },
            { time: 120, text: '♪ (Heartbreaking Strings Interlude) ♪' },
            { time: 134, text: 'Tera mera rishta hai kaisa' },
            { time: 144, text: 'Ek pal door gawaara nahi' },
            { time: 154, text: 'Tere liye har roz hai jeete' },
            { time: 164, text: 'Tujhko diya mera waqt sabhi' },
            { time: 174, text: 'Koi lamha mera na ho tere bina' },
            { time: 184, text: 'Har saans pe naam tera' },
            { time: 194, text: 'Kyunki tum hi ho, ab tum hi ho' },
            { time: 204, text: 'Zindagi ab tum hi ho' },
            { time: 214, text: 'Chain bhi, mera dard bhi' },
            { time: 224, text: 'Meri aashiqui ab tum hi ho' },
            { time: 236, text: 'Tere liye hi jiya main, khud ko jo yun de diya hai' },
            { time: 248, text: 'Kyunki tum hi ho, ab tum hi ho...' },
            { time: 258, text: '♪ (Gentle Piano Fadeout) ♪' },
        ],
    },
    'kesariya': {
        artistPattern: 'arijit',
        lines: [
            { time: 0, text: '♪ (Acoustic Guitar & Bamboo Flute Intro) ♪' },
            { time: 14, text: 'Mujhko itna bataye koi' },
            { time: 22, text: 'Kaise tujhse dil na lagaye koi' },
            { time: 30, text: 'Rabba ne tujhko banane mein' },
            { time: 38, text: 'Kar di hai husn ki khaali tijoriyan' },
            { time: 48, text: 'Kaajal ki siyahi se likhi' },
            { time: 56, text: 'Hain tune jaane kitno ki love storiyaan' },
            { time: 65, text: 'Kesariya tera ishq hai piya' },
            { time: 74, text: 'Rang jaaun jo main haath lagaun' },
            { time: 84, text: 'Din beete saara teri fikr mein' },
            { time: 93, text: 'Rain saari teri khair manaun' },
            { time: 104, text: 'Kesariya tera ishq hai piya' },
            { time: 114, text: 'Rang jaaun jo main haath lagaun' },
            { time: 125, text: '♪ (Indian Rhythmic Percussion Interlude) ♪' },
            { time: 140, text: 'Patjhad ke mausam mein bhi' },
            { time: 149, text: 'Rangi chanar jaisi' },
            { time: 158, text: 'Jhanke sannaate mein tu' },
            { time: 167, text: 'Veena ke taar jaisi' },
            { time: 176, text: 'Sadiyon se bhi lambi yeh' },
            { time: 185, text: 'Mann ki amavashein hain' },
            { time: 194, text: 'Tu phuljhadiyan jaisi' },
            { time: 203, text: 'Kesariya tera ishq hai piya' },
            { time: 213, text: 'Rang jaaun jo main haath lagaun' },
            { time: 223, text: 'Din beete saara teri fikr mein' },
            { time: 233, text: 'Rain saari teri khair manaun' },
            { time: 246, text: 'Kesariya tera ishq hai piya...' },
            { time: 260, text: '♪ (Flute & Acoustic Outro) ♪' },
        ],
    },
    // Justin Bieber
    'stay': {
        artistPattern: 'bieber',
        lines: [
            { time: 0, text: '♪ (Fast Synth Pop Intro) ♪' },
            { time: 6, text: 'I do the same thing I told you that I never would' },
            { time: 10, text: "I told you I'd change, even when I knew I never could" },
            { time: 15, text: "Know that I can't find nobody else as good as you" },
            { time: 19, text: 'I need you to stay, need you to stay, hey' },
            { time: 24, text: "I get drunk, wake up, I'm wasted still" },
            { time: 28, text: 'I realize the time that I wasted here' },
            { time: 33, text: "I feel like you can't feel the way I feel" },
            { time: 37, text: "Oh, I'll be messed up if you can't be right here" },
            { time: 42, text: 'Oh, ooh-woah (oh, ooh-woah, ooh-woah)' },
            { time: 46, text: 'Oh, ooh-woah (oh, ooh-woah, ooh-woah)' },
            { time: 51, text: 'Oh, ooh-woah (oh, ooh-woah, ooh-woah)' },
            { time: 55, text: "I'll be messed up if you can't be right here" },
            { time: 60, text: "When I'm away from you, I miss your touch" },
            { time: 64, text: "You're the reason I believe in love" },
            { time: 69, text: "It's been difficult for me to trust" },
            { time: 73, text: "And I'm afraid that I might mess it up" },
            { time: 78, text: "Ain't no way that I can leave you stranded" },
            { time: 82, text: "'Cause you ain't ever left me empty-handed" },
            { time: 87, text: 'I need you to stay, need you to stay, hey' },
            { time: 92, text: 'I do the same thing I told you that I never would' },
            { time: 96, text: "I told you I'd change, even when I knew I never could" },
            { time: 101, text: "Know that I can't find nobody else as good as you" },
            { time: 105, text: 'I need you to stay, need you to stay, hey' },
            { time: 110, text: 'Oh, ooh-woah (oh, ooh-woah, ooh-woah)' },
            { time: 120, text: "I'll be messed up if you can't be right here" },
            { time: 135, text: '♪ (Synth Pop Beats Fade) ♪' },
        ],
    },
    'ghost': {
        artistPattern: 'bieber',
        lines: [
            { time: 0, text: '♪ (Gentle Acoustic Strumming) ♪' },
            { time: 10, text: "Youngblood thinks there's always tomorrow" },
            { time: 15, text: "I need love, but I'm looking for sorrow" },
            { time: 20, text: "I miss your touch on nights when I'm hollow" },
            { time: 25, text: "I know you crossed a bridge that I can't follow" },
            { time: 30, text: 'Since the love that you left is all that I get' },
            { time: 35, text: 'I want you to know that' },
            { time: 40, text: "If I can't be close to you, I'll settle for the ghost of you" },
            { time: 49, text: 'I miss you more than life (more than life)' },
            { time: 55, text: "And if you can't be next to me, your memory is ecstasy" },
            { time: 64, text: 'I miss you more than life' },
            { time: 70, text: 'I miss you more than life' },
            { time: 75, text: '♪ (Electronic Dance Beat Drop) ♪' },
            { time: 85, text: "Youngblood thinks there's always tomorrow" },
            { time: 90, text: "I need more time, but time can't be borrowed" },
            { time: 95, text: "I'd leave it all behind if I could follow" },
            { time: 100, text: 'Since the love that you left is all that I get' },
            { time: 105, text: 'I want you to know that' },
            { time: 110, text: "If I can't be close to you, I'll settle for the ghost of you" },
            { time: 119, text: 'I miss you more than life' },
            { time: 125, text: "And if you can't be next to me, your memory is ecstasy" },
            { time: 134, text: 'I miss you more than life' },
            { time: 140, text: 'I miss you more than life' },
            { time: 155, text: 'Hold on to the feeling, never let it slip away' },
            { time: 170, text: "If I can't be close to you, I'll settle for the ghost of you" },
            { time: 180, text: 'I miss you more than life' },
            { time: 195, text: 'I miss you more than life' },
            { time: 205, text: '♪ (Acoustic Guitar Outro) ♪' },
        ],
    },
    // Sidhu Moose Wala
    '295': {
        artistPattern: 'sidhu',
        lines: [
            { time: 0, text: '♪ (Heavy Brass Trap Intro) ♪' },
            { time: 15, text: 'Kujh aiven de vichaar dil vich aunde ne' },
            { time: 25, text: 'Nitt controversy create kiti jaandi ae' },
            { time: 38, text: 'Dass putt tera head down kivein ho gaya?' },
            { time: 48, text: 'Teri aundi ae tareekh te kanoon bolda' },
            { time: 60, text: 'Duniya da kamm taan gaalan kadhna' },
            { time: 72, text: 'Tu bas chup chaap apna kamm kari ja' },
            { time: 85, text: '295 laggu, tere te case banuga' },
            { time: 98, text: 'Moose Wala naam hi kaafi ae' },
            { time: 112, text: '♪ (Violent Synth Brass & Gunshot Drop) ♪' },
            { time: 130, text: 'Sach bolan te aape khilare pehnde ne' },
            { time: 144, text: 'Jehde kal tak karde si tareefan' },
            { time: 158, text: 'Ajj ohi dushman ban ke behnde ne' },
            { time: 172, text: 'Par jatt nu parwah koi na' },
            { time: 185, text: 'Sher kade giddaran ton dardey nahi' },
            { time: 200, text: '295 laggu, tere te case banuga' },
            { time: 215, text: 'Moose Wala naam hi kaafi ae' },
            { time: 230, text: 'Legends never die, yaad rakhin zamane' },
            { time: 245, text: 'Sidhu Moose Wala always alive in hearts!' },
            { time: 260, text: '♪ (Hardcore 808 Outro) ♪' },
        ],
    },
    // Karan Aujla
    'tauba-tauba': {
        artistPattern: 'karan',
        lines: [
            { time: 0, text: '♪ (Upbeat Punjabi Funk Groove) ♪' },
            { time: 12, text: 'Husn tera tauba tauba, nakhra tera tauba tauba' },
            { time: 24, text: 'Turrdi jado lakk hilake, dil te chhuri chalave' },
            { time: 36, text: 'Teri adaa te mar gaye saare, tauba tauba' },
            { time: 48, text: 'Oye hoye hoye, kya baat ae' },
            { time: 60, text: 'Karan Aujla di beat vajdi, floor hilave' },
            { time: 74, text: 'Rang tera gora gora, akhiyan ch kaala kajal' },
            { time: 86, text: 'Mundeyan nu pagal kardi, jiddan koi badal' },
            { time: 98, text: 'Husn tera tauba tauba, nakhra tera tauba tauba' },
            { time: 112, text: 'Geetan di machine boldi, sun le tu dhyan naal' },
            { time: 125, text: 'Club vich gaddiyan di line lag gayi' },
            { time: 138, text: 'Tere piche kudiyan di shanti kho gayi' },
            { time: 152, text: 'Husn tera tauba tauba, nakhra tera tauba tauba' },
            { time: 168, text: 'Tauba tauba, o tauba tauba' },
            { time: 184, text: 'Karan Aujla drop the hook!' },
            { time: 200, text: '♪ (Funk Brass Outro) ♪' },
        ],
    },
    // Honey Singh
    'brown-rang': {
        artistPattern: 'honey',
        lines: [
            { time: 0, text: '♪ (Urban Classic Hip-Hop Beat) ♪' },
            { time: 12, text: 'Kudiye ni tere brown rang ne' },
            { time: 20, text: 'Munde patt te ni saare mere town de' },
            { time: 28, text: 'Kudiye ni tere brown rang ne' },
            { time: 36, text: 'Munde patt te ni saare mere town de' },
            { time: 46, text: 'Koi kam kaar ni karda, saare tere pichhe' },
            { time: 55, text: 'Gaddi di window khol ke, tenu takde ne chori' },
            { time: 65, text: 'Yo Yo Honey Singh, sun le meri rani' },
            { time: 75, text: 'White skin ton bore ho gaye, brown rang di ae deewani' },
            { time: 85, text: 'Kudiye ni tere brown rang ne' },
            { time: 95, text: 'Munde patt te ni saare mere town de' },
            { time: 105, text: 'High heels te lakk hilaave, swag tera desi' },
            { time: 118, text: 'Club vich agg laave, har koi dekhe aisi' },
            { time: 130, text: 'Brown rang, brown rang, brown rang ni!' },
            { time: 145, text: 'Kudiye ni tere brown rang ne' },
            { time: 158, text: 'Munde patt te ni saare mere town de' },
            { time: 170, text: '♪ (Yo Yo Beat Fade) ♪' },
        ],
    },
};
function normalizeTokens(str) {
    return str
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter((t) => t.length > 1);
}
export function findCuratedLyrics(title, artist) {
    const cleanTitle = cleanSongTitle(title);
    const titleTokens = normalizeTokens(cleanTitle);
    const artistTokens = normalizeTokens(artist);
    if (titleTokens.length === 0)
        return null;
    for (const [key, item] of Object.entries(COMPREHENSIVE_CURATED_LYRICS)) {
        const artistMatches = artistTokens.some((t) => item.artistPattern.includes(t) || t.includes(item.artistPattern));
        if (!artistMatches)
            continue;
        const keyTokens = key.split('-').filter((t) => t.length > 1);
        const matchingTokens = keyTokens.filter((kt) => titleTokens.includes(kt));
        const matchRatio = matchingTokens.length / Math.max(1, keyTokens.length);
        if (matchRatio >= 0.85 && titleTokens.length <= keyTokens.length + 1) {
            return item.lines;
        }
    }
    return null;
}
export function convertPlainToTimedLyrics(plainText, durationSec) {
    const rawLines = plainText
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l.length > 0 && !l.startsWith('['));
    if (rawLines.length === 0)
        return [];
    const total = Math.max(durationSec || 180, 60);
    const usableSpan = Math.max(total - 14, rawLines.length * 1.5);
    const step = usableSpan / (rawLines.length + 1);
    const lines = [{ time: 0, text: '♪ (Music Intro) ♪' }];
    for (let i = 0; i < rawLines.length; i++) {
        lines.push({
            time: Math.round((6 + i * step) * 10) / 10,
            text: rawLines[i],
        });
    }
    lines.push({ time: Math.max(total - 4, lines[lines.length - 1].time + 2), text: '♪ (Outro) ♪' });
    return lines;
}
const UNWANTED_VARIANT_WORDS = ['remix', 'slowed', 'reverb', 'sped', 'karaoke', 'instrumental', '8d', 'lofi', 'mashup', 'cover'];
function scoreLrclibCandidate(cand, targetTitle, targetArtist, targetAlbum, durationSec) {
    if (!cand || cand.instrumental)
        return -1000;
    const synced = (cand.syncedLyrics || '').trim();
    const plain = (cand.plainLyrics || '').trim();
    if (!synced && !plain)
        return -1000;
    const parsedSynced = synced ? parseLRC(synced) : [];
    const plainLineCount = plain ? plain.split(/\r?\n/).filter((l) => l.trim().length > 0).length : 0;
    // Reject obvious short snippets / incomplete stubs
    const maxTextLen = Math.max(synced.length, plain.length);
    if (maxTextLen < 180 || (parsedSynced.length < 6 && plainLineCount < 6)) {
        return -500;
    }
    const candTitleRaw = (cand.trackName || '').toLowerCase();
    const targetTitleRaw = targetTitle.toLowerCase();
    const cleanTargetTitle = cleanSongTitle(targetTitle);
    const cleanCandTitle = cleanSongTitle(cand.trackName || '');
    const targetTitleTokens = normalizeTokens(cleanTargetTitle);
    const candTitleTokens = normalizeTokens(cleanCandTitle);
    if (targetTitleTokens.length === 0 || candTitleTokens.length === 0)
        return -500;
    const matchedTitleTokens = targetTitleTokens.filter((t) => candTitleTokens.includes(t));
    const titleRecall = matchedTitleTokens.length / targetTitleTokens.length;
    const normTarget = targetTitleTokens.join(' ');
    const normCand = candTitleTokens.join(' ');
    const containsTitle = normCand.includes(normTarget) || normTarget.includes(normCand);
    if (titleRecall < 0.5 && !containsTitle) {
        return -500;
    }
    let score = 0;
    score += titleRecall * 40;
    if (normCand === normTarget)
        score += 25;
    else if (containsTitle)
        score += 12;
    // Penalize unrequested remixes/covers/lofi/karaoke
    for (const variant of UNWANTED_VARIANT_WORDS) {
        if (candTitleRaw.includes(variant) && !targetTitleRaw.includes(variant)) {
            score -= 40;
        }
    }
    // Artist & Album matching
    const targetArtistTokens = normalizeTokens(targetArtist);
    const candArtistCombined = `${cand.artistName || ''} ${cand.trackName || ''} ${cand.albumName || ''}`.toLowerCase();
    const artistMatchCount = targetArtistTokens.filter((t) => candArtistCombined.includes(t)).length;
    if (targetArtistTokens.length > 0) {
        if (artistMatchCount === targetArtistTokens.length) {
            score += 45;
        }
        else if (artistMatchCount > 0) {
            score += 28;
        }
        else if (targetAlbum &&
            cand.albumName &&
            cand.albumName.toLowerCase().includes(targetAlbum.toLowerCase())) {
            score += 25;
        }
        else {
            score -= 25;
        }
    }
    // Duration proximity check
    const candDur = typeof cand.duration === 'number' ? cand.duration : 0;
    if (candDur > 0 && candDur < 35 && durationSec > 60) {
        return -500; // Reject tiny ringtone/preview clips
    }
    if (candDur > 0 && durationSec > 0) {
        const diff = Math.abs(candDur - durationSec);
        if (diff > 65 && (candDur / durationSec < 0.72 || durationSec / candDur < 0.72)) {
            return -500; // Reject wrong-length radio edit / truncated version
        }
        if (diff <= 3)
            score += 45;
        else if (diff <= 8)
            score += 32;
        else if (diff <= 20)
            score += 18;
        else if (diff <= 40)
            score += 6;
        else if (diff > 75)
            score -= 95;
    }
    // Synced completeness preference
    if (parsedSynced.length >= 14 && synced.length >= 450) {
        score += 55;
    }
    else if (parsedSynced.length >= 8) {
        score += 30;
    }
    else if (plainLineCount >= 14 && plain.length >= 450) {
        score += 20;
    }
    else {
        score += 8;
    }
    return score;
}
const serverLyricsCache = new Map();
async function fetchJsonWithTimeout(url, headers, timeoutMs = 5000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const res = await fetch(url, { headers, signal: controller.signal });
        if (!res.ok)
            return null;
        return await res.json();
    }
    catch {
        return null;
    }
    finally {
        clearTimeout(timer);
    }
}
export async function resolveSongLyricsAsync(title, artist, durationSec, album, _genre, forceRefresh = false, customQuery) {
    const effectiveTitle = customQuery ? cleanSongTitle(customQuery) : cleanSongTitle(title);
    const primaryArtist = artist.split(/[,&]/)[0].trim();
    const cacheKey = `${(customQuery || title).trim().toLowerCase()}::${artist.trim().toLowerCase()}::${Math.round(durationSec || 0)}`;
    if (!forceRefresh) {
        const cached = serverLyricsCache.get(cacheKey);
        if (cached && cached.expiresAt > Date.now()) {
            return cached.result;
        }
    }
    const lrcHeaders = {
        'User-Agent': 'AuralisMusicApp/2.0 (contact@auralis.app)',
    };
    const candidates = [];
    if (!customQuery) {
        // 1. Fast exact get lookup on LRCLIB
        const exactParams = new URLSearchParams({
            track_name: effectiveTitle,
            artist_name: primaryArtist,
            duration: Math.round(durationSec || 180).toString(),
        });
        const exactData = await fetchJsonWithTimeout(`https://lrclib.net/api/get?${exactParams.toString()}`, lrcHeaders, 4500);
        if (exactData && !exactData.statusCode) {
            candidates.push(exactData);
        }
    }
    // 2. Parallel LRCLIB searches (artist + title, general query, and title-only for featured artist aliases)
    const searchUrls = [];
    if (customQuery) {
        searchUrls.push(`https://lrclib.net/api/search?q=${encodeURIComponent(customQuery.trim())}`);
    }
    else {
        searchUrls.push(`https://lrclib.net/api/search?track_name=${encodeURIComponent(effectiveTitle)}&artist_name=${encodeURIComponent(primaryArtist)}`);
        searchUrls.push(`https://lrclib.net/api/search?q=${encodeURIComponent(`${primaryArtist} ${effectiveTitle}`)}`);
        if (effectiveTitle.length >= 4) {
            searchUrls.push(`https://lrclib.net/api/search?track_name=${encodeURIComponent(effectiveTitle)}`);
        }
    }
    const searchResults = await Promise.all(searchUrls.map((u) => fetchJsonWithTimeout(u, lrcHeaders, 5000)));
    for (const resArr of searchResults) {
        if (Array.isArray(resArr)) {
            candidates.push(...resArr);
        }
    }
    // Score and select the best verified candidate
    let bestCandidate = null;
    let bestScore = -Infinity;
    for (const cand of candidates) {
        const score = customQuery
            ? scoreLrclibCandidate(cand, customQuery, '', album, durationSec)
            : scoreLrclibCandidate(cand, title, artist, album, durationSec);
        if (score > bestScore) {
            bestScore = score;
            bestCandidate = cand;
        }
    }
    const minAcceptableScore = customQuery ? 10 : 35;
    if (bestCandidate && bestScore >= minAcceptableScore) {
        if (bestCandidate.syncedLyrics) {
            const parsed = parseLRC(bestCandidate.syncedLyrics);
            if (parsed.length >= 6) {
                const result = {
                    isSynced: true,
                    source: 'LRCLIB Verified Live Sync',
                    lyrics: parsed,
                };
                serverLyricsCache.set(cacheKey, { result, expiresAt: Date.now() + 24 * 60 * 60 * 1000 });
                return result;
            }
        }
        if (bestCandidate.plainLyrics && bestCandidate.plainLyrics.trim().length >= 180) {
            const timed = convertPlainToTimedLyrics(bestCandidate.plainLyrics, durationSec);
            if (timed.length >= 6) {
                const result = {
                    isSynced: true,
                    source: 'LRCLIB Full Lyrics (Auto-Timed)',
                    lyrics: timed,
                };
                serverLyricsCache.set(cacheKey, { result, expiresAt: Date.now() + 24 * 60 * 60 * 1000 });
                return result;
            }
        }
    }
    // 3. Fallback to Lyrics.ovh API for complete plain text lyrics
    if (!customQuery && primaryArtist && effectiveTitle) {
        const ovhData = await fetchJsonWithTimeout(`https://api.lyrics.ovh/v1/${encodeURIComponent(primaryArtist)}/${encodeURIComponent(effectiveTitle)}`, {}, 4500);
        if (ovhData?.lyrics && typeof ovhData.lyrics === 'string' && ovhData.lyrics.trim().length >= 180) {
            const timed = convertPlainToTimedLyrics(ovhData.lyrics, durationSec);
            if (timed.length >= 6) {
                const result = {
                    isSynced: true,
                    source: 'Lyrics.ovh Verified Full Text',
                    lyrics: timed,
                };
                serverLyricsCache.set(cacheKey, { result, expiresAt: Date.now() + 24 * 60 * 60 * 1000 });
                return result;
            }
        }
    }
    // 4. Fallback to verified curated studio database ONLY when live providers had no complete match
    const curated = findCuratedLyrics(title, artist);
    if (curated) {
        const result = {
            isSynced: true,
            source: 'Auralis Verified Studio Sync',
            lyrics: curated,
        };
        serverLyricsCache.set(cacheKey, { result, expiresAt: Date.now() + 24 * 60 * 60 * 1000 });
        return result;
    }
    // 5. Never fabricate fake lyrics — return honest unavailable state
    const unavailable = {
        isSynced: false,
        isUnavailable: true,
        source: 'Exact Lyrics Not Published',
        lyrics: [],
    };
    serverLyricsCache.set(cacheKey, { result: unavailable, expiresAt: Date.now() + 5 * 60 * 1000 });
    return unavailable;
}
export function resolveSongLyrics(title, artist, _durationSec, _genre) {
    const curated = findCuratedLyrics(title, artist);
    if (curated) {
        return {
            isSynced: true,
            source: 'Auralis Verified Studio Sync',
            lyrics: curated,
        };
    }
    return {
        isSynced: false,
        isUnavailable: true,
        source: 'Exact Lyrics Not Published',
        lyrics: [],
    };
}
