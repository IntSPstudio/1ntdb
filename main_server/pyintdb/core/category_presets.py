"""English and Finnish labels grouped by the installation's product entity keys."""

# Each heading is entity|English|Finnish. Child rows are English|Finnish.
_LIBRARY = """
oil_and_chemical|Oils and chemicals|Öljyt ja kemikaalit
Engine oils|Moottoriöljyt
Transmission oils|Vaihteistoöljyt
Hydraulic oils|Hydrauliöljyt
Lubricants|Voiteluaineet
Greases|Rasvat
Rust removers|Ruosteenirrottajat
Moisture repellents|Kosteudensuoja-aineet
Coolants|Jäähdytysnesteet
Brake fluids|Jarrunesteet
Windscreen fluids|Lasinpesunesteet
Solvents|Liuottimet
Fuel additives|Polttoaineen lisäaineet

electrical_accessory|Electrical accessories|Sähkö- ja liitäntätarvikkeet
Extension leads|Jatkojohdot
Power strips|Jakorasiat ja jatkopistorasiat
Plug adapters|Pistokesovittimet
Power supplies|Virtalähteet
Chargers|Laturit
Timers|Ajastimet
Sockets|Pistorasiat
Light switches|Valokatkaisimet
Junction boxes|Jakorasiat
Cable reels|Kaapelikelat

electrical_consumable|Batteries and lighting|Paristot ja valaistus
Batteries|Paristot
Rechargeable batteries|Akut
Button cells|Nappiparistot
Light bulbs|Lamput
LED strips|LED-nauhat
Fluorescent tubes|Loisteputket
Fuses|Sulakkeet
Electrical tape|Sähköteipit

electronic_component|Electronic components|Elektroniikan komponentit
Resistors|Vastukset
Capacitors|Kondensaattorit
Inductors|Kelat
Diodes|Diodit
LEDs|Ledit
Transistors|Transistorit
Integrated circuits|Mikropiirit
Microcontrollers|Mikrokontrollerit
Relays|Releet
Switches|Kytkimet
Connectors|Liittimet
Circuit boards|Piirilevyt
Displays|Näytöt
Prototyping boards|Koekytkentälevyt

literature|Books and periodicals|Kirjat ja lehdet
Fiction|Kaunokirjallisuus
Nonfiction|Tietokirjat
Textbooks|Oppikirjat
Manuals|Käyttöohjeet
Reference books|Hakuteokset
Cookbooks|Keittokirjat
Comics|Sarjakuvat
Magazines|Aikakauslehdet
Newspapers|Sanomalehdet
Maps|Kartat
Audiobooks|Äänikirjat

entertainment|Games and media|Pelit ja fyysiset mediat
Board games|Lautapelit
Card games|Korttipelit
Puzzles|Palapelit
Video games|Videopelit
Films|Elokuvat
TV series|TV-sarjat
Music CDs|Musiikki-CD:t
Vinyl records|Vinyylilevyt

furniture|Furniture|Huonekalut
Tables|Pöydät
Writing desks|Kirjoituspöydät
Chairs|Tuolit
Office chairs|Työtuolit
Sofas|Sohvat
Beds|Sängyt
Mattresses|Patjat
Wardrobes|Vaatekaapit
Drawer units|Lipastot
Outdoor furniture|Pihakalusteet

office_product|Office supplies and equipment|Toimistotarvikkeet ja -laitteet
Printer paper|Tulostuspaperit
Notebooks|Muistikirjat
Pens|Kynät
Markers|Tussit
Labels|Etiketit
Envelopes|Kirjekuoret
Folders|Kansiot
Adhesive notes|Muistilaput
Office tape|Toimistoteipit
Staplers|Nitojat
Ink cartridges|Mustekasetit
Toner cartridges|Värikasetit
Calculators|Laskimet
Shredders|Silppurit

outdoor_equipment|Sports and outdoors|Ulkoilu- ja urheiluvälineet
Backpacks|Reput
Tents|Teltat
Sleeping bags|Makuupussit
Camping stoves|Retkikeittimet
Torches|Taskulamput
Cycling accessories|Pyöräilytarvikkeet
Fishing supplies|Kalastustarvikkeet
Fitness equipment|Kuntoiluvälineet
Ball games|Pallopelit
Winter sports|Talviurheilu
Water sports|Vesiurheilu

hand_tool|Hand tools|Käsityökalut
Screwdrivers|Ruuvitaltat
Spanners|Kiintoavaimet
Socket tools|Hylsytyökalut
Hex keys|Kuusiokoloavaimet
Pliers|Pihdit
Hammers|Vasarat
Hand saws|Käsisahat
Files|Viilat
Clamps|Puristimet
Scissors|Sakset
Tool sets|Työkalusarjat
Toolboxes|Työkalupakit

power_tool|Power tools|Sähkötyökalut
Drills|Porakoneet
Impact drivers|Iskevät ruuvinvääntimet
Power saws|Sähkösahat
Sanders|Hiomakoneet
Angle grinders|Kulmahiomakoneet
Heat guns|Kuumailmapuhaltimet
Tool batteries|Työkaluakut
Drill bits|Poranterät
Screwdriver bits|Ruuvauskärjet
Saw blades|Sahanterät
Abrasives|Hiomatarvikkeet

specialized_tool|Specialized tools|Erikoistyökalut
Vehicle tools|Ajoneuvotyökalut
Bicycle tools|Polkupyörätyökalut
Soldering equipment|Juotostarvikkeet
Crimping tools|Puristuspihdit
Plumbing tools|Putkityökalut
Torque wrenches|Momenttiavaimet
Pullers|Ulosvetimet
Lifting equipment|Nostovälineet

paint|Paints and aerosols|Maalit ja aerosolit
Interior paints|Sisämaalit
Exterior paints|Ulkomaalit
Primers|Pohjamaalit
Spray paints|Spraymaalit
Varnishes|Lakat
Wood stains|Petsit
Thinners|Ohenteet
Brushes|Siveltimet
Paint rollers|Maalitelat
Masking supplies|Suojaustarvikkeet
Maintenance sprays|Huoltosuihkeet

food_and_drinks|Food and drinks|Ruoka ja juomat
Energy drinks|Energiajuomat
Soft drinks|Virvoitusjuomat
Sports drinks|Urheilujuomat
Water|Vedet
Mineral water|Kivennäisvedet
Juices|Mehut
Smoothies|Smoothiet
Coffee|Kahvi
Tea|Tee
Cocoa|Kaakao
Drink concentrates|Juomatiivisteet
Plant drinks|Kasvijuomat
Protein drinks|Proteiinijuomat
Alcohol-free drinks|Alkoholittomat juomat
Beer|Oluet
Cider|Siiderit
Long drinks|Lonkerot
Wine|Viinit
Spirits|Väkevät alkoholijuomat
Milk|Maidot
Dairy products|Maitotuotteet
Yogurts|Jogurtit
Cheese|Juustot
Cream|Kermat
Quark|Rahkat
Eggs|Kananmunat
Butter and spreads|Voit ja levitteet
Cooking oils|Ruokaöljyt
Meat|Liha
Poultry|Siipikarja
Minced meat|Jauheliha
Cold cuts|Leikkeleet
Sausages|Makkarat
Fish|Kala
Seafood|Äyriäiset ja nilviäiset
Plant proteins|Kasviproteiinit
Vegetables|Vihannekset
Root vegetables|Juurekset
Potatoes|Perunat
Fruit|Hedelmät
Berries|Marjat
Mushrooms|Sienet
Fresh herbs|Tuoreyrtit
Bread|Leivät
Crispbread|Näkkileivät
Pastries|Leivonnaiset
Breakfast cereals|Murot ja myslit
Flakes and grains|Hiutaleet ja suurimot
Pasta|Pastat
Noodles|Nuudelit
Rice|Riisit
Legumes|Palkokasvit
Flour|Jauhot
Baking supplies|Leivontatarvikkeet
Sugar and sweeteners|Sokerit ja makeutusaineet
Spices|Mausteet
Spice blends|Mausteseokset
Salt|Suola
Dried herbs|Kuivatut yrtit
Stocks and bouillons|Liemivalmisteet
Sauces|Kastikkeet
Ketchup and mustard|Ketsupit ja sinapit
Dressings|Salaatinkastikkeet
Vinegar|Etikat
Preserves|Säilykkeet
Jams and marmalades|Hillot ja marmeladit
Honey|Hunaja
Frozen foods|Pakasteet
Ice cream|Jäätelöt
Ready meals|Valmisruoat
Soups|Keitot
Salads|Salaatit
Pizzas|Pizzat
Sandwiches|Täytetyt leivät
Snacks|Naposteltavat
Crisps|Sipsit
Popcorn|Popcornit
Nuts and seeds|Pähkinät ja siemenet
Dried fruit|Kuivatut hedelmät
Sweets|Makeiset
Chocolate|Suklaat
Biscuits|Keksit
Chewing gum|Purukumit
Desserts|Jälkiruoat
Snack bars|Välipalapatukat
Baby food|Lastenruoat
Sports nutrition|Urheiluravinteet

vehicle_and_equipment_parts|Vehicle and equipment parts and accessories|Ajoneuvojen ja kaluston osat ja tarvikkeet
Engine parts|Moottorin osat
Transmission parts|Voimansiirron osat
Brake parts|Jarruosat
Suspension parts|Alustan osat
Electrical components|Sähköjärjestelmän osat
Lighting|Valaisimet
Heating systems|Lämmitysjärjestelmät
Parking heater parts|Seisontalämmittimien osat
Cooling system parts|Jäähdytysjärjestelmän osat
Fuel system parts|Polttoainejärjestelmän osat
Exhaust system parts|Pakoputkiston osat
Hydraulic components|Hydrauliikan osat
Pneumatic components|Paineilmajärjestelmän osat
Body parts|Korin osat
Interior accessories|Sisätilan tarvikkeet
Trailer parts|Perävaunujen osat

cleaning_product|Cleaning products|Puhdistustuotteet
All-purpose cleaners|Yleispuhdistusaineet
Dishwashing liquids|Astianpesuaineet
Dishwasher tablets|Konetiskitabletit
Laundry detergents|Pyykinpesuaineet
Fabric softeners|Huuhteluaineet
Stain removers|Tahranpoistoaineet
Window cleaners|Ikkunanpesuaineet
Bathroom cleaners|Kylpyhuoneen puhdistusaineet
Disinfectants|Desinfiointiaineet
Car care products|Autonhoitotuotteet
Cleaning cloths|Siivousliinat
Sponges|Pesusienet
Mops|Mopit
Bin bags|Roskakassit
Paper towels|Talouspaperit

clothing_and_linen|Clothing and textiles|Vaatteet ja kodintekstiilit
Shirts|Paidat
Trousers|Housut
Jackets|Takit
Underwear|Alusvaatteet
Socks|Sukat
Shoes|Kengät
Hats|Päähineet
Gloves|Käsineet
Workwear|Työvaatteet
Sportswear|Urheiluvaatteet
Towels|Pyyhkeet
Bed linen|Vuodevaatteet
Curtains|Verhot
Rugs|Matot
Tablecloths|Pöytäliinat

pharmacy_product|Pharmacy products|Apteekkituotteet
Vitamins|Vitamiinit
Minerals|Kivennäisaineet
Food supplements|Ravintolisät
Pain relief|Kipulääkkeet
Allergy products|Allergiatuotteet
Cold remedies|Flunssatuotteet
Eye care|Silmänhoitotuotteet
Wound care|Haavanhoitotuotteet
First aid supplies|Ensiaputarvikkeet

home_appliance|Home appliances|Kodinkoneet
Refrigerators|Jääkaapit
Freezers|Pakastimet
Ovens|Uunit
Cookers|Liedet
Microwave ovens|Mikroaaltouunit
Dishwashers|Astianpesukoneet
Washing machines|Pyykinpesukoneet
Tumble dryers|Kuivausrummut
Vacuum cleaners|Pölynimurit
Fans|Tuulettimet
Air purifiers|Ilmanpuhdistimet
Heaters|Lämmittimet

hygiene_product|Personal hygiene|Hygieniatuotteet
Soaps|Saippuat
Shower gels|Suihkugeelit
Shampoos|Shampoot
Conditioners|Hoitoaineet
Toothpaste|Hammastahnat
Toothbrushes|Hammasharjat
Dental floss|Hammaslangat
Deodorants|Deodorantit
Shaving supplies|Parranajotarvikkeet
Toilet paper|WC-paperit
Tissues|Nenäliinat
Menstrual products|Kuukautissuojat
Diapers|Vaipat

makeup|Cosmetics|Kosmetiikka
Skin care|Ihonhoitotuotteet
Moisturizers|Kosteusvoiteet
Sun care|Aurinkosuojat
Fragrances|Tuoksut
Face makeup|Kasvomeikit
Eye makeup|Silmämeikit
Lip products|Huulituotteet
Nail care|Kynsienhoitotuotteet
Hair styling|Hiustenmuotoilutuotteet

kitchen_accessory|Kitchen supplies and small appliances|Keittiötarvikkeet ja pienkoneet
Pots|Kattilat
Frying pans|Paistinpannut
Baking dishes|Uunivuoat
Baking utensils|Leivontavälineet
Cooking utensils|Ruoanlaittovälineet
Cutting boards|Leikkuulaudat
Plates|Lautaset
Bowls|Kulhot
Glasses|Juomalasit
Mugs|Mukit
Cutlery|Ruokailuvälineet
Food containers|Ruokarasiat
Foils and wraps|Foliot ja kelmut
Coffee makers|Kahvinkeittimet
Kettles|Vedenkeittimet
Toasters|Leivänpaahtimet
Blenders|Tehosekoittimet
Kitchen scales|Keittiövaa'at

storage_equipment|Storage equipment|Säilytyskalusteet ja -tarvikkeet
Shelves|Hyllyt
Storage boxes|Säilytyslaatikot
Organizers|Lokerikot
Baskets|Korit
Storage bags|Säilytyspussit
Hooks|Koukut
Clothes hangers|Vaateripustimet
Packing materials|Pakkausmateriaalit

pet_food|Pet food|Lemmikkien ruoat
Dog food|Koiranruoat
Cat food|Kissanruoat
Fish food|Kalanruoat
Bird food|Linnunruoat
Small animal food|Pieneläinten ruoat
Pet treats|Lemmikkien herkut

pet_item|Pet supplies|Lemmikkitarvikkeet
Pet toys|Lemmikkien lelut
Leads|Taluttimet
Collars and harnesses|Pannat ja valjaat
Pet beds|Lemmikkien pedit
Feeding bowls|Ruokakupit
Cat litter|Kissanhiekat
Grooming supplies|Turkinhoitotarvikkeet
Aquarium supplies|Akvaariotarvikkeet

filter|Filters|Suodattimet
Air filters|Ilmansuodattimet
Cabin filters|Raitisilmasuodattimet
Oil filters|Öljynsuodattimet
Fuel filters|Polttoainesuodattimet
Water filters|Vedensuodattimet
Ventilation filters|Ilmanvaihtosuodattimet
Vacuum cleaner filters|Pölynimurisuodattimet
Coffee filters|Suodatinpussit

iot_device|IoT devices and sensors|IoT-laitteet ja anturit
Temperature sensors|Lämpötila-anturit
Humidity sensors|Kosteusanturit
Motion sensors|Liiketunnistimet
Leak sensors|Vuotoanturit
Air quality sensors|Ilmanlaatuanturit
Smart plugs|Älypistorasiat
Smart lights|Älyvalot
Smart home hubs|Kotiautomaatiokeskukset
Energy meters|Energiamittarit

computer_part|Computer parts|Tietokoneen osat
Processors|Suorittimet
Motherboards|Emolevyt
Memory modules|Muistimoduulit
Graphics cards|Näytönohjaimet
Hard drives|Kiintolevyt
Solid state drives|SSD-levyt
Computer cases|Tietokonekotelot
Cooling systems|Jäähdytysratkaisut
Computer power supplies|Tietokoneiden virtalähteet
Expansion cards|Laajennuskortit

computer_peripheral|Computer peripherals|Tietokoneen oheislaitteet
Keyboards|Näppäimistöt
Mice|Hiiret
Mouse pads|Hiirimatot
Monitors|Tietokonenäytöt
Printers|Tulostimet
Scanners|Skannerit
Barcode readers|Viivakoodinlukijat
Webcams|Verkkokamerat
Docking stations|Telakointiasemat
USB hubs|USB-keskittimet
USB cables|USB-kaapelit
Video cables|Näyttökaapelit
Memory cards|Muistikortit
USB flash drives|Muistitikut
External drives|Ulkoiset levyt
Game controllers|Peliohjaimet

network_equipment|Network equipment|Verkkolaitteet
Routers|Reitittimet
Network switches|Verkkokytkimet
Modems|Modeemit
Wireless access points|Langattomat tukiasemat
Network adapters|Verkkosovittimet
Network cables|Verkkokaapelit
Fibre optics|Valokuitutarvikkeet
Network storage|Verkkolevyt
Patch panels|Kytkentäpaneelit

audio_equipment|Audio equipment|Äänilaitteet
Headphones|Kuulokkeet
Headsets|Kuulokemikrofonit
Speakers|Kaiuttimet
Microphones|Mikrofonit
Amplifiers|Vahvistimet
Radios|Radiot
Record players|Levysoittimet
Audio interfaces|Äänikortit
Audio cables|Äänikaapelit
Mixers|Miksauspöydät

computer|Computers and mobile devices|Tietokoneet, puhelimet ja tabletit
Desktop computers|Pöytätietokoneet
Laptops|Kannettavat tietokoneet
Mini PCs|Minitietokoneet
Servers|Palvelimet
Single-board computers|Yhden piirilevyn tietokoneet
Tablets|Tabletit
Smartphones|Älypuhelimet
Mobile phones|Matkapuhelimet
Smartwatches|Älykellot
E-readers|Lukulaitteet

building_material|Building materials|Rakennusmateriaalit
Timber|Puutavara
Boards and panels|Rakennuslevyt
Insulation|Eristeet
Cement and mortar|Sementit ja laastit
Tiles|Laatat
Flooring|Lattiamateriaalit
Pipes|Putket
Metal profiles|Metalliprofiilit
Sealants|Tiivistysmassat
Adhesives|Liimat
Fillers|Tasoitteet
Weatherstrips|Tiivisteet

electrical_wire|Electrical wiring|Sähköasennusjohdot
Installation cables|Asennuskaapelit
Flexible cords|Liitäntäjohdot
Single-core wires|Yksijohtimiset johdot
Signal cables|Signaalikaapelit
Coaxial cables|Koaksiaalikaapelit
Speaker wire|Kaiutinjohdot
Cable ducts|Kaapelikourut
Heat shrink tubing|Kutistesukat

fastener|Fasteners|Ruuvit, pultit ja muut kiinnikkeet
Wood screws|Puuruuvit
Machine screws|Koneruuvit
Sheet metal screws|Peltiruuvit
Bolts|Pultit
Nuts|Mutterit
Washers|Aluslevyt
Nails|Naulat
Rivets|Niitit
Wall plugs|Tulpat
Anchors|Ankkurit
Threaded rods|Kierretangot
Cable ties|Nippusiteet
Hose clamps|Letkunkiristimet

specialized_equipment|Specialized and measuring equipment|Erikois- ja mittalaitteet
Multimeters|Yleismittarit
Oscilloscopes|Oskilloskoopit
Thermometers|Lämpömittarit
Pressure gauges|Painemittarit
Scales|Vaa'at
Calipers|Työntömitat
Tape measures|Rullamitat
Spirit levels|Vesivaa'at
Distance meters|Etäisyysmittarit
Diagnostic devices|Diagnostiikkalaitteet

mounting_accessory|Mounting accessories|Telineet ja kiinnitystarvikkeet
Wall mounts|Seinätelineet
Monitor arms|Näyttövarret
Phone holders|Puhelintelineet
Tripods|Kolmijalat
Shelf brackets|Hyllynkannattimet
Cable clips|Kaapelikiinnikkeet
Hinges|Saranat
Mounting plates|Kiinnityslevyt

garden|Garden supplies|Puutarhatarvikkeet
Seeds|Siemenet
Seedlings|Taimet
Houseplants|Huonekasvit
Soil|Mullat
Fertilizers|Lannoitteet
Plant pots|Ruukut
Garden hoses|Puutarhaletkut
Watering supplies|Kastelutarvikkeet
Garden tools|Puutarhatyökalut
Lawn mowers|Ruohonleikkurit
Plant supports|Kasvituet
Composting supplies|Kompostointitarvikkeet
Snow tools|Lumityökalut
"""


def category_presets():
    for group in _LIBRARY.strip().split("\n\n"):
        header, *children = group.splitlines()
        entity, english, finnish = header.split("|")
        yield entity, english, finnish, [line.split("|") for line in children]
