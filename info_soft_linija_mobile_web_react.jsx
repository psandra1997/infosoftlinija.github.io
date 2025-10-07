import React, { useEffect, useState } from "react";

// InfoSOFT Linija Mobile - Single-file React prototype
// - Tailwind CSS utility classes used for styling
// - Assumes Tailwind is configured in the host project
// - Uses localStorage as default data provider and provides stubbed API functions
// - Export default React component for quick preview

// Data models (JS objects) used in this prototype:
// - Operator: { id, name }
// - Line: { id, name }
// - Place (MestoIsporuke): { id, partnerId, address, lineId, name }
// - Article: { code, name, jm }
// - Entry (PrometLinija): { id, operatorId, lineId, date, placeId, articleCode, qty, return }

// Utility: generate simple id
const uid = () => Math.random().toString(36).slice(2, 9);

// --- Stubbed API / persistence layer ---
// In a real app, replace these with fetch(...) calls to your API.
const STORAGE_KEY = "infoSoftDemoData_v1";

const seedDemo = () => ({
  operators: [{ id: 1, name: "Petar Operater", password: "1234" }],
  lines: [
    { id: 10, name: "Linija A" },
    { id: 11, name: "Linija B" }
  ],
  places: [
    { id: 100, partnerId: 1, address: "Bulevar 1", lineId: 10, name: "Kupac 1" },
    { id: 101, partnerId: 2, address: "Trg 5", lineId: 10, name: "Kupac 2" },
    { id: 102, partnerId: 3, address: "Ulica 7", lineId: 11, name: "Kupac 3" }
  ],
  articles: [
    { code: "860001", name: "Hleb", jm: "kom" },
    { code: "860002", name: "Mleko 1l", jm: "kom" },
    { code: "860003", name: "Kafa 200g", jm: "kom" }
  ],
  entries: []
});

function loadStore() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    const demo = seedDemo();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(demo));
    return demo;
  }
  try {
    return JSON.parse(raw);
  } catch (e) {
    const demo = seedDemo();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(demo));
    return demo;
  }
}

function saveStore(store){
  localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
}

// API-like functions
const api = {
  async login(operatorId, password) {
    const store = loadStore();
    const op = store.operators.find(o => o.id === Number(operatorId) && o.password === password);
    if (!op) throw new Error("Pogrešna šifra ili lozinka");
    return op;
  },
  async getLines() {
    const store = loadStore();
    return store.lines;
  },
  async getPlacesByLine(lineId) {
    const store = loadStore();
    return store.places.filter(p => p.lineId === Number(lineId));
  },
  async getArticles() {
    const store = loadStore();
    return store.articles;
  },
  async getEntriesForOperator(operatorId) {
    const store = loadStore();
    return store.entries.filter(e => e.operatorId === Number(operatorId));
  },
  async addOrUpdateEntry(entry) {
    const store = loadStore();
    if (!entry.id) {
      entry.id = uid();
      store.entries.push(entry);
    } else {
      const idx = store.entries.findIndex(e => e.id === entry.id);
      if (idx >= 0) store.entries[idx] = entry;
      else store.entries.push(entry);
    }
    saveStore(store);
    return entry;
  },
  async deleteEntry(entryId){
    const store = loadStore();
    store.entries = store.entries.filter(e => e.id !== entryId);
    saveStore(store);
    return true;
  }
};

// --- UI Component ---
export default function InfoSoftWebPrototype(){
  // Auth
  const [operatorId, setOperatorId] = useState(1);
  const [password, setPassword] = useState("");
  const [operator, setOperator] = useState(null);

  // Data
  const [lines, setLines] = useState([]);
  const [selectedLine, setSelectedLine] = useState(null);
  const [places, setPlaces] = useState([]);
  const [articles, setArticles] = useState([]);

  // Current flow state
  const [selectedPlace, setSelectedPlace] = useState(null);
  const [selectedArticle, setSelectedArticle] = useState(null);
  const [qty, setQty] = useState(0);
  const [ret, setRet] = useState(0);
  const [entries, setEntries] = useState([]);
  const [editingId, setEditingId] = useState(null);

  // Load static lists
  useEffect(()=>{
    api.getLines().then(setLines);
    api.getArticles().then(setArticles);
  },[]);

  useEffect(()=>{
    if(operator) api.getEntriesForOperator(operator.id).then(setEntries);
  },[operator]);

  // When line changes, fetch places
  useEffect(()=>{
    if(selectedLine) api.getPlacesByLine(selectedLine.id).then(setPlaces);
    else setPlaces([]);
    setSelectedPlace(null);
  },[selectedLine]);

  async function handleLogin(e){
    e.preventDefault();
    try{
      const op = await api.login(operatorId, password);
      setOperator(op);
    }catch(err){
      alert(err.message);
    }
  }

  function resetEntryForm(){
    setSelectedArticle(null);
    setQty(0);
    setRet(0);
    setEditingId(null);
  }

  async function addEntry(){
    if(!operator) return alert("Niste prijavljeni");
    if(!selectedLine) return alert("Izaberite liniju");
    if(!selectedPlace) return alert("Izaberite mesto isporuke");
    if(!selectedArticle) return alert("Izaberite artikal");
    if(Number(qty) === 0 && Number(ret) === 0) return alert("Unesite količinu ili povrat");

    const newEntry = {
      id: editingId || undefined,
      operatorId: operator.id,
      lineId: selectedLine.id,
      date: new Date().toISOString().slice(0,10),
      placeId: selectedPlace.id,
      articleCode: selectedArticle.code,
      qty: Number(qty),
      return: Number(ret)
    };
    const saved = await api.addOrUpdateEntry(newEntry);
    const all = await api.getEntriesForOperator(operator.id);
    setEntries(all);
    resetEntryForm();
  }

  async function startEdit(entry){
    setEditingId(entry.id);
    setSelectedLine(lines.find(l=>l.id===entry.lineId) || null);
    const pls = await api.getPlacesByLine(entry.lineId);
    setPlaces(pls);
    setSelectedPlace(pls.find(p=>p.id===entry.placeId));
    setSelectedArticle((await api.getArticles()).find(a=>a.code===entry.articleCode));
    setQty(entry.qty);
    setRet(entry.return);
  }

  async function removeEntry(id){
    if(!confirm("Da li ste sigurni da želite obrisati ovaj unos?")) return;
    await api.deleteEntry(id);
    const all = await api.getEntriesForOperator(operator.id);
    setEntries(all);
  }

  function exportCSV(){
    if(entries.length===0) return alert("Nema zapisa za izvoz");
    const header = ["id","operatorId","lineId","date","placeId","articleCode","qty","return"];
    const csv = [header.join(","), ...entries.map(e=>header.map(h=>e[h]).join(","))].join("\n");
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'promet_linija_export.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  // --- UI JSX ---
  if(!operator) return (
    <div className="max-w-2xl mx-auto mt-12 p-6 bg-white rounded-2xl shadow">
      <h1 className="text-2xl font-semibold mb-4">infoSOFT Linija Mobile — Web prototip</h1>
      <form onSubmit={handleLogin} className="space-y-4">
        <div>
          <label className="block text-sm font-medium">Operater ID</label>
          <input type="number" value={operatorId} onChange={e=>setOperatorId(e.target.value)} className="mt-1 block w-full rounded-md border p-2" />
        </div>
        <div>
          <label className="block text-sm font-medium">Lozinka</label>
          <input type="password" value={password} onChange={e=>setPassword(e.target.value)} className="mt-1 block w-full rounded-md border p-2" />
        </div>
        <div className="flex items-center gap-3">
          <button className="px-4 py-2 bg-sky-600 text-white rounded">Prijavi se</button>
          <button type="button" className="px-4 py-2 border rounded" onClick={()=>{
            // quick demo login
            setPassword('1234'); setOperatorId(1);
            setTimeout(()=>document.querySelector('form')?.dispatchEvent(new Event('submit',{cancelable:true, bubbles:true})), 50);
          }}>Demo login</button>
        </div>
      </form>
    </div>
  );

  return (
    <div className="max-w-5xl mx-auto mt-6 p-6 bg-white rounded-2xl shadow">
      <header className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold">infoSOFT Linija Mobile</h2>
          <div className="text-sm text-slate-600">Operater: {operator.name} (ID: {operator.id})</div>
        </div>
        <div className="flex items-center gap-3">
          <button className="px-3 py-1 border rounded" onClick={()=>{ setOperator(null); setPassword(''); }}>Odjava</button>
        </div>
      </header>

      <main className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Left column: Line, Place selection */}
        <section className="md:col-span-1 p-4 border rounded">
          <h3 className="font-semibold mb-3">1) Linija i mesto</h3>
          <div className="space-y-3">
            <div>
              <label className="block text-sm">Linija</label>
              <select className="mt-1 block w-full border rounded p-2" value={selectedLine?.id||""} onChange={e=>{
                const l = lines.find(x=>String(x.id)===e.target.value);
                setSelectedLine(l||null);
              }}>
                <option value="">-- izaberite liniju --</option>
                {lines.map(l=> <option key={l.id} value={l.id}>{l.name}</option>)}
              </select>
            </div>

            <div>
              <label className="block text-sm">Mesto isporuke</label>
              <select className="mt-1 block w-full border rounded p-2" value={selectedPlace?.id||""} onChange={e=>{
                const p = places.find(x=>String(x.id)===e.target.value);
                setSelectedPlace(p||null);
              }}>
                <option value="">-- izaberite kupca --</option>
                {places.map(p=> <option key={p.id} value={p.id}>{p.name} — {p.address}</option>)}
              </select>
            </div>

            <div className="text-xs text-slate-500">Napomena: šifra linije i operatora može biti zapamćena u podešavanjima (demo napomena).</div>
          </div>
        </section>

        {/* Middle column: Article selection and input */}
        <section className="md:col-span-1 p-4 border rounded">
          <h3 className="font-semibold mb-3">2) Artikal i količina</h3>

          <div>
            <label className="block text-sm">Artikal</label>
            <select className="mt-1 block w-full border rounded p-2" value={selectedArticle?.code||""} onChange={e=>{
              const a = articles.find(x=>x.code===e.target.value);
              setSelectedArticle(a||null);
            }}>
              <option value="">-- izaberite artikal --</option>
              {articles.map(a=> <option key={a.code} value={a.code}>{a.name} ({a.jm})</option>)}
            </select>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2">
            <div>
              <label className="block text-sm">Količina</label>
              <input type="number" value={qty} onChange={e=>setQty(e.target.value)} className="mt-1 block w-full rounded-md border p-2" />
            </div>
            <div>
              <label className="block text-sm">Povrat</label>
              <input type="number" value={ret} onChange={e=>setRet(e.target.value)} className="mt-1 block w-full rounded-md border p-2" />
            </div>
          </div>

          <div className="mt-4 flex gap-2">
            <button className="px-3 py-2 bg-green-600 text-white rounded" onClick={addEntry}>{editingId? 'Ažuriraj' : 'Upiši'}</button>
            <button className="px-3 py-2 border rounded" onClick={resetEntryForm}>Očisti</button>
          </div>

          <div className="mt-4 text-sm text-slate-600">Možete unositi više artikala za istog kupca. Ako ponovo unesete isti artikal, možete ga izmeniti nakon što se pojavi u tabeli.</div>
        </section>

        {/* Right column: Entries table */}
        <section className="md:col-span-1 p-4 border rounded col-span-full md:col-span-1">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold">3) Unosi (PrometLinija)</h3>
            <div className="flex gap-2">
              <button className="px-2 py-1 border rounded" onClick={exportCSV}>Izvezi CSV</button>
              <button className="px-2 py-1 border rounded" onClick={async ()=>{ const all = await api.getEntriesForOperator(operator.id); setEntries(all); }}>Osveži</button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm table-auto">
              <thead>
                <tr className="text-left bg-slate-100">
                  <th className="p-2">Datum</th>
                  <th className="p-2">Kupac</th>
                  <th className="p-2">Artikal</th>
                  <th className="p-2">Kol</th>
                  <th className="p-2">Povr</th>
                  <th className="p-2">Akcije</th>
                </tr>
              </thead>
              <tbody>
                {entries.length===0 && <tr><td colSpan={6} className="p-4 text-center text-slate-500">Nema unetih slogova</td></tr>}
                {entries.map(e=>{
                  const place = places.find(p=>p.id===e.placeId) || loadStore().places.find(p=>p.id===e.placeId);
                  const art = articles.find(a=>a.code===e.articleCode) || loadStore().articles.find(a=>a.code===e.articleCode);
                  return (
                    <tr key={e.id} className="border-b">
                      <td className="p-2">{e.date}</td>
                      <td className="p-2">{place? `${place.name}` : e.placeId}</td>
                      <td className="p-2">{art? art.name : e.articleCode}</td>
                      <td className="p-2">{e.qty}</td>
                      <td className="p-2">{e.return}</td>
                      <td className="p-2">
                        <div className="flex gap-2">
                          <button className="px-2 py-1 border rounded" onClick={()=>startEdit(e)}>Izmeni</button>
                          <button className="px-2 py-1 border rounded" onClick={()=>removeEntry(e.id)}>Obriši</button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      <footer className="mt-6 text-xs text-slate-500">Demo: podaci se čuvaju lokalno u pregledniku (localStorage). Zamenite api.* funkcije sa realnim endpointima da biste integrisali server.</footer>
    </div>
  );
}
