/* TEMVÉRA catalogue data. The admin app will replace these entries and photos. */
window.TV_ROOMS=[
 ['fragrance','Fragrance'],['wear','Wear'],['jewellery','Jewellery'],['bags-shoes','Bags & Shoes'],['skin','Skin'],['living','Living']];
window.TV_PRODUCTS=[
 {id:'spray',room:'fragrance',name:'Signature eau de parfum',price:38500,line:'One spray at eight. Still there at eight.',detail:'Eau de parfum, 50ml. Warm amber and soft woods with a bright citrus open. Spray on pulse points after you moisturise.',isNew:0},
 {id:'fabric',room:'wear',name:'Soft knit cardigan',price:24000,line:'For the office AC that never takes a day off.',detail:'Light, breathable knit with a relaxed fit. Throw it over a dress or a shirt and forget about it.',sizes:['S','M','L','XL'],isNew:0},
 {id:'collar',room:'wear',name:'Ankara print jacket',price:32000,line:'Print that speaks before you do.',detail:'Structured jacket in bold ankara print with a crisp contrast collar. Easy over plain trousers or a slip dress.',sizes:['S','M','L','XL'],isNew:0},
 {id:'necklace',room:'jewellery',name:'Crystal statement necklace',price:27500,line:'Walk in. Let them look.',detail:'Crystal collar necklace with an adjustable chain. Made to sit just under the collarbone.',isNew:0},
 {id:'goldneck',room:'jewellery',name:'Filigree drop earrings',price:21000,line:'For the aunty who already has everything.',detail:'Gold-tone filigree drops with a secure hook back. Light enough for a full day.',isNew:0},
 {id:'rings',room:'jewellery',name:'Small gold hoops',price:12500,line:'The pair you never take off.',detail:'Small gold-tone hoops with a hinged clasp. Comfortable enough to sleep in.',isNew:1},
 {id:'afro',room:'jewellery',name:'Cowrie hoop earrings',price:9800,line:'Old meaning, new shape.',detail:'Wide hoops lined with natural cowrie shells. Light on the ear, loud in the room.',isNew:1},
 {id:'flower',room:'jewellery',name:'Fine chain pendant',price:15000,line:'Quiet, and noticed anyway.',detail:'A slim chain with a small pendant drop. Wear it alone or layer it.',isNew:1},
 {id:'suede',room:'bags-shoes',name:'Buckle suede sandals',price:19500,line:'Built for real roads.',detail:'Soft suede straps, adjustable buckles and a cushioned footbed.',sizes:['37','38','39','40','41','42'],isNew:0},
 {id:'heels',room:'bags-shoes',name:'Strappy block heels',price:26000,line:'They make it to the last song.',detail:'A steady block heel with soft straps that do not dig in. Dance-floor tested.',sizes:['37','38','39','40','41'],isNew:0},
 {id:'tote',room:'bags-shoes',name:'Everyday leather tote',price:45000,line:'Market, office, airport. Same bag.',detail:'Full-grain leather that softens and deepens with use. Fits a laptop, a charger and the rest of the day.',isNew:0},
 {id:'satchel',room:'bags-shoes',name:'Grey buckle satchel',price:39000,line:'Laptop, charger, the whole day.',detail:'Structured satchel with two buckle straps, a top handle and a detachable shoulder strap.',isNew:0},
 {id:'cream2',room:'skin',name:'Daily body cream',price:8500,line:'Skin that looks rested, even when you are not.',detail:'A rich, fast-sinking cream for everyday use. Best on damp skin after a shower.',isNew:0},
 {id:'cream1',room:'skin',name:'Hand cream',price:5200,line:'For hands that do everything.',detail:'A non-greasy hand cream in a travel tube. Keep one in every bag.',isNew:1},
 {id:'candle',room:'living',name:'Scented candle',price:11000,line:'Something soft for when you get home.',detail:'A clean-burning candle in a reusable glass. Light it for an hour at a time.',isNew:0},
 {id:'tray',room:'living',name:'Wood serving board',price:16500,line:'For guests, keys or a quiet still life.',detail:'Solid wood board with a natural edge. Wipe clean and oil now and then.',isNew:1},
 {id:'mirror',room:'living',name:'Round wall mirror',price:34000,line:'More light, more room, one last look.',detail:'A round mirror with a slim metal frame. Hangs from a single hook.',isNew:1}
];
window.TV_P=Object.fromEntries(window.TV_PRODUCTS.map(p=>[p.id,p]));
window.TV_ROOM=Object.fromEntries(window.TV_ROOMS);
window.TV_NAIRA=n=>'₦'+n.toLocaleString('en-NG');

