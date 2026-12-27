// Lê o save dentro do navegador. O arquivo chega aqui e não vai para a internet: só o resultado volta para a página.
// O código de leitura é o mesmo do leitor instalado (Python), rodando com Pyodide.
let pronto;
async function preparar() {
  const r = await fetch("/leitura.json");
  if (!r.ok) throw new Error("O site não entregou a leitura. Tente de novo.");
  const pacote = await r.json(), { loadPyodide } = await import(pacote.pyodide + "pyodide.mjs");
  const py = await loadPyodide({ indexURL: pacote.pyodide });
  for (const [nome, texto] of Object.entries(pacote.arquivos)) {
    py.FS.mkdirTree("/leitura/" + nome.replace(/\/?[^/]+$/, ""));
    py.FS.writeFile("/leitura/" + nome, texto);
  }
  py.runPython("import sys; sys.path.insert(0, '/leitura')");
  return { py, nav: py.pyimport("navegador") };
}

self.onmessage = async e => {
  const m = e.data;
  try {
    const { py, nav } = await (pronto ??= preparar());
    if (m.tipo === "preparar") return self.postMessage({ id: m.id });
    if (m.tipo === "abrir") {
      py.FS.writeFile("/save.sav", new Uint8Array(m.save));
      const r = JSON.parse(nav.abrir("/save.sav"));
      py.FS.unlink("/save.sav");
      return self.postMessage({ id: m.id, ...r });
    }
    if (m.tipo === "montar") {
      const r = JSON.parse(nav.montar(m.mtime, m.censo ?? undefined)), telas = {};
      for (const rota of r.telas) { telas[rota] = py.FS.readFile(`/saida/${rota}.gz`); py.FS.unlink(`/saida/${rota}.gz`); }
      return self.postMessage({ id: m.id, ...r, telas }, Object.values(telas).map(b => b.buffer));
    }
    throw new Error("pedido desconhecido");
  } catch (x) {
    if (!m || m.tipo === "preparar") pronto = undefined;       // falhou ao carregar: a próxima tentativa começa do zero
    self.postMessage({ id: m && m.id, erro: String((x && x.message) || x).slice(0, 300) });
  }
};
