// Language suggestions from regional locales, keyed by country registry code.
let contactLanguageListId = 0;
const countryLocaleLanguages = {
  "AD": "ca",
  "AE": "ar en",
  "AF": "fa ps uz",
  "AG": "en",
  "AI": "en",
  "AL": "sq",
  "AM": "hy",
  "AO": "ln pt",
  "AR": "es",
  "AS": "en",
  "AT": "de en",
  "AU": "en",
  "AW": "nl",
  "AX": "sv",
  "AZ": "az",
  "BA": "bs hr sr",
  "BB": "en",
  "BD": "bn ccp",
  "BE": "de en fr nl",
  "BF": "ff fr",
  "BG": "bg",
  "BH": "ar",
  "BI": "en fr rn",
  "BJ": "fr yo",
  "BL": "fr",
  "BM": "en",
  "BN": "ms",
  "BO": "es qu",
  "BQ": "nl",
  "BR": "es kgp pt yrl",
  "BS": "en",
  "BT": "dz",
  "BW": "en tn",
  "BY": "be ru",
  "BZ": "en es",
  "CA": "en fr iu moh",
  "CC": "en",
  "CD": "fr ln lu sw",
  "CF": "fr ln sg",
  "CG": "fr ln",
  "CH": "de en fr gsw it pt rm wae",
  "CI": "fr",
  "CK": "en",
  "CL": "arn es",
  "CM": "agq bas dua en ewo ff fr jgo kkj ksf mgo mua nmg nnh yav",
  "CN": "bo ii mn ug zh",
  "CO": "es yrl",
  "CR": "es",
  "CU": "es",
  "CV": "kea pt",
  "CW": "nl",
  "CX": "en",
  "CY": "el en tr",
  "CZ": "cs",
  "DE": "de dsb en hsb ksh nds",
  "DJ": "aa ar fr so",
  "DK": "da en fo",
  "DM": "en",
  "DO": "es",
  "DZ": "ar fr kab tzm",
  "EC": "es qu",
  "EE": "et",
  "EG": "ar",
  "ER": "aa ar byn en ssy ti tig",
  "ES": "ast ca es eu gl oc",
  "ET": "aa am om so ti wal",
  "FI": "en fi se smn sms sv",
  "FJ": "en",
  "FK": "en",
  "FM": "en",
  "FO": "fo",
  "FR": "br ca co fr gsw oc",
  "GA": "fr",
  "GB": "cy en ga gd kw",
  "GD": "en",
  "GE": "ka os",
  "GF": "fr",
  "GG": "en",
  "GH": "ak ee en ff ha",
  "GI": "en",
  "GL": "da kl",
  "GM": "en ff",
  "GN": "ff fr nqo",
  "GP": "fr",
  "GQ": "es fr pt",
  "GR": "el",
  "GT": "es quc",
  "GU": "en",
  "GW": "ff pt",
  "GY": "en",
  "HK": "en zh",
  "HN": "es",
  "HR": "hr",
  "HT": "fr",
  "HU": "hu",
  "ID": "en id jv ms su",
  "IE": "en ga",
  "IL": "ar en he",
  "IM": "en gv",
  "IN": "as bgc bho bn bo brx ccp doi en gu hi kn kok ks mai ml mni mr ne or pa raj sa sat sd ta te ur",
  "IO": "en",
  "IQ": "ar ckb lrc",
  "IR": "ckb fa lrc mzn",
  "IS": "is",
  "IT": "ca de fur it sc",
  "JE": "en",
  "JM": "en",
  "JO": "ar",
  "JP": "ja",
  "KE": "dav ebu en guz kam ki kln luo luy mas mer om saq so sw teo",
  "KG": "ky ru",
  "KH": "km",
  "KI": "en",
  "KM": "ar fr",
  "KN": "en",
  "KP": "ko",
  "KR": "ko",
  "KW": "ar",
  "KY": "en",
  "KZ": "kk ru",
  "LA": "lo",
  "LB": "ar",
  "LC": "en",
  "LI": "de gsw",
  "LK": "si ta",
  "LR": "en ff vai",
  "LS": "en st",
  "LT": "lt",
  "LU": "de fr lb pt",
  "LV": "lv",
  "LY": "ar",
  "MA": "ar fr shi tzm zgh",
  "MC": "fr",
  "MD": "ro ru",
  "ME": "sr",
  "MF": "fr",
  "MG": "en fr mg",
  "MH": "en",
  "MK": "mk sq",
  "ML": "bm fr khq ses",
  "MM": "my",
  "MN": "mn",
  "MO": "en pt zh",
  "MP": "en",
  "MQ": "fr",
  "MR": "ar ff fr",
  "MS": "en",
  "MT": "en mt",
  "MU": "en fr mfe",
  "MV": "dv en",
  "MW": "en",
  "MX": "es",
  "MY": "en ms ta",
  "MZ": "mgh pt seh",
  "NA": "af en naq",
  "NC": "fr",
  "NE": "dje ff fr ha twq",
  "NF": "en",
  "NG": "bin en ff ha ibb ig kr pcm yo",
  "NI": "es",
  "NL": "en fy nds nl",
  "NO": "nb nn se sma smj",
  "NP": "ne",
  "NR": "en",
  "NU": "en",
  "NZ": "en mi",
  "OM": "ar",
  "PA": "es",
  "PE": "es qu",
  "PF": "fr",
  "PG": "en",
  "PH": "ceb en es fil",
  "PK": "en pa ps sd ur",
  "PL": "pl",
  "PM": "fr",
  "PN": "en",
  "PR": "en es",
  "PS": "ar",
  "PT": "pt",
  "PW": "en",
  "PY": "es gn",
  "QA": "ar",
  "RE": "fr",
  "RO": "ro",
  "RS": "sr",
  "RU": "ba ce cu cv os ru sah tt",
  "RW": "en fr rw",
  "SA": "ar",
  "SB": "en",
  "SC": "en fr",
  "SD": "ar en",
  "SE": "en se sma smj sv",
  "SG": "en ms ta zh",
  "SH": "en",
  "SI": "en sl",
  "SJ": "nb",
  "SK": "sk",
  "SL": "en ff",
  "SM": "it",
  "SN": "dyo ff fr wo",
  "SO": "ar so",
  "SR": "nl",
  "SS": "ar en nus",
  "ST": "pt",
  "SV": "es",
  "SX": "en nl",
  "SY": "ar fr syr",
  "SZ": "en ss",
  "TC": "en",
  "TD": "ar fr",
  "TG": "ee fr",
  "TH": "th",
  "TJ": "tg",
  "TK": "en",
  "TL": "pt",
  "TM": "tk",
  "TN": "ar fr",
  "TO": "en to",
  "TR": "tr",
  "TT": "en",
  "TV": "en",
  "TW": "zh",
  "TZ": "asa bez en jmc kde ksb lag mas rof rwk sbp sw vun",
  "UA": "ru uk",
  "UG": "cgg en lg nyn sw teo xog",
  "UM": "en",
  "US": "chr en es haw lkt",
  "UY": "es",
  "UZ": "uz",
  "VA": "it la",
  "VC": "en",
  "VE": "es yrl",
  "VG": "en",
  "VI": "en",
  "VN": "vi",
  "VU": "en fr",
  "WF": "fr",
  "WS": "en",
  "XK": "sq sr",
  "YE": "ar",
  "YT": "fr",
  "ZA": "af en nr nso ss st tn ts ve xh zu",
  "ZM": "bem en",
  "ZW": "en nd sn"
};
/* Contact card sections used by the registry editor. */
function contactKindLabel(kind) {
  return kind === "person" ? settingsText("Person", "Henkilö") :
    kind === "organization" ? settingsText("Organization", "Organisaatio") : settingsText("Unspecified", "Määrittämätön");
}

function mountContactCard(form, record, contacts, addresses, countries) {
  const t = settingsText;
  const host = form.querySelector("[data-contact-card]");
  host.replaceChildren();
  const inputs = {};
  const lists = {};
  function element(tag, parent, text) {
    const node = document.createElement(tag);
    parent.append(node);
    if (text) node.textContent = text;
    return node;
  }
  function field(parent, title, value, choices, type = "text") {
    const label = element("label", parent, title);
    label.className = "settings-field";
    const input = element(choices ? "select" : "input", label);
    if (choices) {
      input.add(new Option("—", ""));
      for (const [key, caption] of choices) input.add(new Option(caption, key));
      if (value && !choices.some(([key]) => String(key) === String(value))) {
        input.add(new Option(t("Unavailable", "Ei käytettävissä") + " #" + value, value));
      }
    } else {
      input.type = type;
      input.maxLength = 255;
    }
    input.value = value ?? "";
    return input;
  }
  const kind = form.elements.kind;
  kind.value = record ? record.kind || "" : "person";
  function panel(title) {
    const node = element("details", host);
    element("summary", node, title);
    return node;
  }
  const main = panel(t("Main","Perustiedot"));
  const grid = parent => {
    const node = element("div", parent);
    node.className = "registry-fields";
    return node;
  };
  function section(key, parent, specs) {
    const container = grid(parent);
    if (key !== "context") container.dataset.contactKind = key;
    inputs[key] ??= {};
    for (const [id, en, fi, type] of specs) {
      inputs[key][id] = field(container, t(en, fi), record?.[key]?.[id], null, type);
    }
  }
  section("person", main, [
    ["call_name","Call name","Kutsumanimi"], ["surname","Surname","Sukunimi"], ["given_names","Given names","Etunimet"],
    ["nickname","Nickname","Lempinimi"], ["former_names","Former names","Entiset nimet"], ["birth_surname","Birth surname","Syntymäsukunimi"],
    ["name_day","Name day","Nimipäivä"], ["birth_date","Birthday","Syntymäpäivä"], ["birthplace","Birthplace","Syntymäpaikka"],
    ["occupations","Occupations","Ammatti"], ["hobbies","Hobbies","Harrastukset"]
  ]);
  section("organization", main, [
    ["legal_name","Legal name","Virallinen nimi"], ["organization_type","Organization type","Organisaation laji"],
    ["trading_names","Trading names","Aputoiminimet"], ["business_id","Business ID","Y-tunnus"],
    ["website","Website","Verkkosivu"], ["iban","IBAN","IBAN"], ["customer_reference","Customer reference","Asiakasviite"]
  ]);
  inputs.person.birth_date.dataset.contactDate = "birthday";
  inputs.person.birth_date.placeholder = t("(YYYY-)MM-DD", "(VVVV-)KK-PP");
  inputs.person.name_day.placeholder = t("MM-DD", "KK-PP");
  const header = form.querySelector("[data-contact-header]");
  inputs.context = {roles: field(header,t("Roles","Roolit"),record?.context?.roles)};
  inputs.context.roles.parentElement.dataset.roles = "";
  const relationTypes = [
    ["spouse","Spouse","Puoliso"], ["sibling","Sibling","Sisarus"], ["parent","Parent of","Vanhempi henkilölle"],
    ["relative","Relative","Sukulainen"], ["friend","Friend","Ystävä"], ["employer","Works for","Työskentelee organisaatiolle"],
    ["member","Member of","Jäsen organisaatiossa"], ["contact_person","Contact person for","Yhteyshenkilö organisaatiolle"]
  ];
  const choices = rows => rows.map(([k,en,fi]) => [k,t(en,fi)]);
  const dates = [["starts_on",t("From","Alkaen"),null,"date"], ["ends_on",t("Until","Asti"),null,"date"]];
  const label = ["label", t("Label or role","Tarkenne tai tehtävä")];
  const collections = [
    ["channels",t("Additional contact channels","Muut yhteyskanavat"),[
      ["kind",t("Channel","Kanava"),choices([["phone","Phone","Puhelin"],["email","Email","Sähköposti"],["social","Social media","Sosiaalinen media"],["website","Website","Verkkosivu"]])],
      label,["value",t("Number, address or username","Numero, osoite tai käyttäjätunnus")]]],
    ["addresses",t("Addresses","Osoitteet"),[["location_id",t("Address","Osoite"),addresses.map(a=>[a.id,[a.name,a.address1,a.city].filter(Boolean).join(" · ")])],label,...dates]],
    ["relations",t("Relationships","Suhteet"),[["kind",t("Relationship","Suhde"),choices(relationTypes)],
      ["related_id",t("Contact","Kontakti"),contacts.filter(c=>c.id!==record?.id).map(c=>[c.id,c.name])],label,...dates]]
  ];
  let relationsPanel;
  for (const [key,title,specs] of collections) {
    const box = panel(title);
    if (key === "relations") relationsPanel = box;
    const rows = element("div", box);
    const add = element("button",box,t("Add","Lisää"));
    add.type = "button";
    lists[key] = [];
    function addRow(values) {
      const row = grid(rows);
      const entry = {};
      for (const [id,caption,options,type] of specs) {
        entry[id] = field(row, caption, values[id], options, type);
        entry[id].required = ["related_id","location_id","kind","value"].includes(id);
      }
      lists[key].push(entry);
      const remove = element("button",row,"×");
      remove.className = "contact-remove";
      remove.setAttribute("aria-label",t("Remove row","Poista rivi"));
      remove.type = "button";
      remove.onclick = () => { lists[key].splice(lists[key].indexOf(entry),1); row.remove(); };
    }
    add.onclick = () => addRow({});
    (record?.[key] || []).forEach(addRow);
  }
  if (record?.incoming_relations?.length) {
    element("h4", relationsPanel, t("Relationships from other cards","Muilta korteilta linkitetyt suhteet"));
    for (const r of record.incoming_relations) {
      const caption = choices(relationTypes).find(([key])=>key===r.kind)?.[1];
      element("p",relationsPanel,[r.name,caption,record.name,r.label].filter(Boolean).join(" · "));
    }
  }
  const other = panel(t("Other","Muut"));
  section("context", other, [
    ["preferred_channel","Preferred contact method","Ensisijainen yhteydenottotapa"],
    ["contact_frequency","Contact frequency","Yhteydenpidon tiheys"], ["last_contact_on","Last contact","Viimeisin yhteydenotto","date"],
    ["first_meeting","Where we met","Missä tutustuimme"], ["first_met_on","First meeting","Ensitapaaminen","date"]
  ]);
  const languageRow = grid(other);
  for (const [key, id, label] of [
    ["person","native_language",t("Native language","Äidinkieli")],
    ["context","communication_language",t("Preferred language","Asiointikieli")],
    ["person","death_date",t("Date of death","Kuolinpäivä")]
  ]) {
    const input = field(languageRow,label,record?.[key]?.[id],null,id === "death_date" ? "date" : "text");
    inputs[key][id] = input;
    if (key === "person") input.parentElement.dataset.contactKind = key;
  }
  const suggestions = element("datalist", host);
  suggestions.id = "contact-languages-" + ++contactLanguageListId;
  const names = new Intl.DisplayNames([t("en","fi")], {type:"language"});
  const languages = new Set(countries.flatMap(country => (countryLocaleLanguages[country.code] || "").split(" ").filter(Boolean)));
  for (const code of [...languages].sort()) suggestions.append(new Option(names.of(code), code));
  for (const input of [inputs.person.native_language, inputs.context.communication_language]) input.setAttribute("list", suggestions.id);
  function updateKind() {
    form.querySelectorAll("[data-contact-kind]").forEach(node => { node.hidden = node.dataset.contactKind !== kind.value; });
    const person = inputs.person;
    form.elements.name.placeholder = kind.value === "person" ?
      [person.call_name.value || person.given_names.value,person.surname.value].filter(Boolean).join(" ") :
      kind.value === "organization" ? inputs.organization.legal_name.value : "";
    form.elements.name.required = !form.elements.name.placeholder.trim();
  }
  kind.options[0].disabled = Boolean(record?.kind);
  let previousKind = kind.value;
  kind.onchange = () => {
    if (previousKind === record?.kind && record?.[previousKind] &&
        Object.values(record[previousKind]).some(Boolean) &&
        !window.confirm(t("Changing kind removes the old kind-specific details when saved. Continue?",
          "Lajin vaihtaminen poistaa vanhan lajin tiedot tallennettaessa. Jatketaanko?"))) {
      kind.value = previousKind;
    }
    previousKind = kind.value;
    updateKind();
  };
  header.oninput = updateKind;
  host.oninput = updateKind;
  updateKind();
  const values = fields => Object.fromEntries(Object.entries(fields).map(([key,input])=>[key,input.value.trim() || null]));
  return data => {
    data.name ||= form.elements.name.placeholder.trim();
    for (const key of ["context",kind.value].filter(Boolean)) data[key] = values(inputs[key]);
    for (const [key,rows] of Object.entries(lists)) data[key] = rows.map(values);
  };
}
