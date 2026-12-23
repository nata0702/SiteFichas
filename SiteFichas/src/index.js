import { DurableObject } from "cloudflare:workers";

// Hash da senha do admin. Se existir o secret ADMIN_SENHA na Cloudflare, ele vale no lugar.
const HASH_ADMIN = "41fbab44c6fe1dfad51d7114af870646ba9298233ca0d8f427ca3a9e69ecb893";
const PONTOS = 6; // pontos que o jogador distribui (cada um sobe um dado)
// atributos, nesta ordem: Força, Agilidade, Vigor, Carisma, Coragem, Intelecto (novos entram sempre no fim)
const NUM_ATR = 6;

// Vida e Sanidade saem dos atributos (ordem: Força, Agilidade, Vigor, Carisma, Coragem, Intelecto).
// Máximo = BASE + 2 x lados do dado do atributo. Mude aqui (e igual em public/index.html).
const DADOS = [6, 8, 10, 12];
const BASE_VIDA = 6, BASE_SAN = 6;
const maxVida = (a, extra = 0) => Math.max(1, BASE_VIDA + 2 * DADOS[a[2]] + extra); // Vigor (+ vida extra que o mestre dá)
const maxSan = (a) => BASE_SAN + 2 * DADOS[a[4]]; // Coragem

// inventário: lista de { nome, peso (kg, por unidade), qtd }
const inventario = (v) =>
  (Array.isArray(v) ? v : []).slice(0, 40)
    .map((x) => ({
      nome: limpo(x?.nome, 40),
      peso: Math.min(99.9, Math.max(0, Math.round((parseFloat(x?.peso) || 0) * 10) / 10)),
      qtd: Math.min(99, Math.max(1, parseInt(x?.qtd, 10) || 1)),
    }))
    .filter((x) => x.nome);

// ataques: lista de { nome, dano, crit, cv } (dano é texto livre, ex.: "1d4")
// crit = o que acontece quando os dados tiram o máximo; cv = número usado por alguns tipos
const CRITS = ["dado", "soma", "rola", "maximo", "dobro", "nada"];
const ataques = (v) =>
  (Array.isArray(v) ? v : []).slice(0, 30)
    .map((x) => ({
      nome: limpo(x?.nome, 40), dano: limpo(x?.dano, 20),
      crit: CRITS.includes(x?.crit) ? x.crit : "dado",
      cv: Math.min(99, Math.max(1, parseInt(x?.cv, 10) || 1)),
    }))
    .filter((x) => x.nome);
const ATAQUES_PADRAO = [{ nome: "Soco", dano: "1d4", crit: "dado", cv: 1 }];
// tipos de ficha: pj (jogador, entra com senha), npc e monstro (só o mestre vê)
const TIPOS = ["pj", "npc", "monstro"];
const EXTRA_MIN = -20, EXTRA_MAX = 500;
// imagens de inspiração de cada ficha (o navegador já reduz antes de enviar)
const MAX_IMAGENS = 8, MAX_TAM_IMAGEM = 600000;
// corpo: 0 baixo, 1 médio, 2 alto (fichas antigas guardavam a altura em cm: converte)
const corpoDe = (f) => (Number.isInteger(f.corpo) && f.corpo >= 0 && f.corpo <= 2 ? f.corpo : (f.altura || 170) < 160 ? 0 : (f.altura || 170) > 180 ? 2 : 1);

const enc = new TextEncoder();
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
const json = (o, status = 200) => Response.json(o, { status, headers: { "cache-control": "no-store" } });
const limpo = (v, max) => String(v ?? "").trim().slice(0, max);
// lê os atributos guardados; fichas antigas (5 atributos) ganham Intelecto em d6
const atrDe = (txt) => lista(JSON.parse(txt || "[]"), NUM_ATR, 3);
const lista = (v, n, max) => Array.from({ length: n }, (_, i) => Math.min(max, Math.max(0, parseInt(v?.[i], 10) || 0)));

export class Sala extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.q("CREATE TABLE IF NOT EXISTS fichas (id INTEGER PRIMARY KEY AUTOINCREMENT, nome TEXT, senha TEXT UNIQUE, visual TEXT, atributos TEXT)");
    // colunas novas (bancos antigos recebem aqui; se já existir, o erro é ignorado)
    for (const c of ["historia TEXT DEFAULT ''", "personalidade TEXT DEFAULT ''", "pronta INTEGER DEFAULT 0", "dano INTEGER DEFAULT 0", "abalo INTEGER DEFAULT 0", "inventario TEXT DEFAULT '[]'", "altura INTEGER DEFAULT 170", "corpo INTEGER DEFAULT -1", "ataques TEXT", "tipo TEXT DEFAULT 'pj'", "extra INTEGER DEFAULT 0"]) {
      try { this.q("ALTER TABLE fichas ADD COLUMN " + c); } catch {}
    }
    this.q("CREATE TABLE IF NOT EXISTS segredo (v TEXT)");
    this.q("CREATE TABLE IF NOT EXISTS mestre (k TEXT PRIMARY KEY, v TEXT)"); // batalha e anotações do mestre
    this.q("CREATE TABLE IF NOT EXISTS imagens (id INTEGER PRIMARY KEY AUTOINCREMENT, ficha INTEGER, dados TEXT)");
    this.q("CREATE TABLE IF NOT EXISTS erros (ip TEXT, t INTEGER)");
    if (!this.q("SELECT v FROM segredo").length) this.q("INSERT INTO segredo VALUES (?)", hex(crypto.getRandomValues(new Uint8Array(32))));
  }
  q(s, ...b) { return [...this.sql.exec(s, ...b)]; }

  async ehAdmin(senha) {
    if (this.env.ADMIN_SENHA) return senha === this.env.ADMIN_SENHA;
    const k = await crypto.subtle.importKey("raw", enc.encode(senha), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: enc.encode("natal-fichas"), iterations: 100000 }, k, 256);
    return hex(bits) === HASH_ADMIN;
  }
  async assinar(dado) {
    const chave = this.q("SELECT v FROM segredo")[0].v + (this.env.ADMIN_SENHA || "");
    const k = await crypto.subtle.importKey("raw", enc.encode(chave), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    return hex(await crypto.subtle.sign("HMAC", k, enc.encode(dado)));
  }
  // quem = "adm" ou o id da ficha
  async quem(req) {
    const [exp, id, sig] = (req.headers.get("authorization") || "").replace("Bearer ", "").split(".");
    if (!sig || !(Number(exp) > Date.now())) return null;
    return sig === (await this.assinar(exp + "." + id)) ? id : null;
  }
  saida(f, adm) {
    const atributos = atrDe(f.atributos);
    // se o mestre subiu os dados além do padrão, o jogador mantém esse total
    const pontos = Math.max(PONTOS, atributos.reduce((a, b) => a + b, 0));
    return {
      id: f.id, nome: f.nome, visual: JSON.parse(f.visual), atributos, pontos,
      historia: f.historia || "", personalidade: f.personalidade || "", pronta: !!f.pronta,
      dano: f.dano || 0, abalo: f.abalo || 0,
      inventario: JSON.parse(f.inventario || "[]"), corpo: corpoDe(f),
      ataques: f.ataques == null ? ATAQUES_PADRAO : JSON.parse(f.ataques),
      tipo: f.tipo || "pj", extra: f.extra || 0,
      ...(adm && { senha: f.senha }),
    };
  }

  // resumo da batalha para um jogador: sem números de vida dos outros, só "ferido", "caído"...
  resumoBatalha(id) {
    const b = JSON.parse(this.q("SELECT v FROM mestre WHERE k = 'batalha'")[0]?.v || "null");
    const L = b && Array.isArray(b.lista) ? b.lista : [];
    if (!L.some((c) => c.id === id && c.tipo === "pj")) return null;
    const fichas = new Map(this.q("SELECT id, atributos, extra, dano FROM fichas").map((f) => [f.id, f]));
    const vez = Math.min(Math.max(0, b.vez | 0), L.length - 1);
    return {
      rodada: b.rodada || 1,
      comecou: L.some((c) => c.ini != null),
      lutadores: L.map((c, i) => {
        const f = fichas.get(c.id);
        const vm = f ? maxVida(atrDe(f.atributos), f.extra || 0) : 1;
        const gasto = c.tipo === "pj" ? f?.dano || 0 : c.dano || 0;
        const r = Math.max(0, vm - gasto) / vm;
        return {
          nome: limpo(c.nome, 40), tipo: TIPOS.includes(c.tipo) ? c.tipo : "pj", voce: c.id === id && c.tipo === "pj", vez: i === vez,
          estado: r <= 0 ? "caído" : r <= 0.25 ? "muito ferido" : r <= 0.6 ? "ferido" : r < 1 ? "arranhado" : "inteiro",
          cond: limpo(c.cond, 60),
        };
      }),
    };
  }

  async fetch(req) {
    const [, , rota, alvo, sub, sub2] = new URL(req.url).pathname.split("/");
    const m = req.method;
    const corpo = m === "POST" || m === "PUT" ? (await req.json().catch(() => null)) || {} : {};

    if (rota === "entrar" && m === "POST") {
      const ip = req.headers.get("CF-Connecting-IP") || "local";
      this.q("DELETE FROM erros WHERE t < ?", Date.now() - 600000);
      if (this.q("SELECT 1 FROM erros WHERE ip = ?", ip).length >= 15) return json({ erro: "Muitas tentativas. Espere 10 minutos." }, 429);
      const senha = String(corpo.senha ?? "").slice(0, 60);
      let id = this.q("SELECT id FROM fichas WHERE senha = ? AND (tipo IS NULL OR tipo = 'pj')", senha)[0]?.id;
      if (!id && (await this.ehAdmin(senha))) id = "adm";
      if (!id) {
        this.q("INSERT INTO erros VALUES (?, ?)", ip, Date.now());
        return json({ erro: "Senha errada." }, 401);
      }
      const dado = Date.now() + 43200000 + "." + id;
      return json({ token: dado + "." + (await this.assinar(dado)) });
    }

    const eu = await this.quem(req);
    if (!eu) return json({ erro: "Entre de novo." }, 401);
    const adm = eu === "adm";
    // jogador: vê se está numa batalha (ordem, de quem é a vez, como cada um está) e a própria vida
    if (rota === "batalha" && m === "GET") {
      if (adm) return json({ batalha: null });
      const eu2 = this.q("SELECT * FROM fichas WHERE id = ?", Number(eu))[0];
      if (!eu2) return json({ erro: "Essa ficha foi apagada." }, 401);
      return json({ dano: eu2.dano || 0, abalo: eu2.abalo || 0, batalha: this.resumoBatalha(eu2.id) });
    }
    if (rota === "mestre") {
      if (!adm) return json({ erro: "Sem permissão." }, 403);
      const pega = (k) => this.q("SELECT v FROM mestre WHERE k = ?", k)[0]?.v;
      const guarda = (k, v) => this.q("INSERT INTO mestre (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v", k, v);
      if (m === "GET") return json({ batalha: JSON.parse(pega("batalha") || "null"), notas: pega("notas") || "" });
      if (m === "PUT" && alvo === "batalha") {
        if (!Array.isArray(corpo.lista)) return json({ erro: "Batalha inválida." }, 400);
        const txt = JSON.stringify({ rodada: corpo.rodada | 0, vez: corpo.vez | 0, lista: corpo.lista.slice(0, 60), log: (Array.isArray(corpo.log) ? corpo.log : []).slice(0, 60).map((x) => limpo(x, 200)) });
        if (txt.length > 100000) return json({ erro: "Batalha grande demais." }, 400);
        guarda("batalha", txt);
        return json({ ok: true });
      }
      if (m === "PUT" && alvo === "notas") {
        guarda("notas", String(corpo.texto ?? "").slice(0, 10000));
        return json({ ok: true });
      }
      return json({ erro: "Não encontrado." }, 404);
    }
    if (rota !== "fichas") return json({ erro: "Não encontrado." }, 404);

    // imagens de inspiração: /api/fichas/:id/imagens (GET lista, POST envia) e /api/fichas/:id/imagens/:img (DELETE)
    if (sub === "imagens") {
      const fid = Number(alvo);
      if (!adm && fid !== Number(eu)) return json({ erro: "Sem permissão." }, 403);
      const f = this.q("SELECT pronta FROM fichas WHERE id = ?", fid)[0];
      if (!f) return json({ erro: "Ficha não encontrada." }, 404);
      if (m === "GET") return json({ imagens: this.q("SELECT id, dados FROM imagens WHERE ficha = ? ORDER BY id", fid) });
      if (!adm && f.pronta) return json({ erro: "Ficha finalizada. Só o mestre pode reabrir." }, 403);
      if (m === "POST") {
        const d = String(corpo.dados ?? "");
        if (d.length > MAX_TAM_IMAGEM || !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(d)) return json({ erro: "Imagem inválida ou grande demais." }, 400);
        if (this.q("SELECT COUNT(*) AS n FROM imagens WHERE ficha = ?", fid)[0].n >= MAX_IMAGENS) return json({ erro: `No máximo ${MAX_IMAGENS} imagens por ficha.` }, 400);
        this.q("INSERT INTO imagens (ficha, dados) VALUES (?, ?)", fid, d);
        return json({ ok: true, id: this.q("SELECT last_insert_rowid() AS id")[0].id });
      }
      if (m === "DELETE") {
        this.q("DELETE FROM imagens WHERE id = ? AND ficha = ?", Number(sub2), fid);
        return json({ ok: true });
      }
      return json({ erro: "Não encontrado." }, 404);
    }
    if (m === "GET") {
      const f = adm ? this.q("SELECT * FROM fichas ORDER BY id") : this.q("SELECT * FROM fichas WHERE id = ?", Number(eu));
      if (!adm && !f.length) return json({ erro: "Essa ficha foi apagada." }, 401);
      return json({ adm, pontos: PONTOS, fichas: f.map((x) => this.saida(x, adm)) });
    }
    if (m === "POST" && adm) {
      const nome = limpo(corpo.nome, 30);
      // duplicar um NPC ou monstro (ex.: vários goblins iguais)
      if (corpo.de !== undefined) {
        const o = this.q("SELECT * FROM fichas WHERE id = ?", Number(corpo.de))[0];
        if (!o || !o.tipo || o.tipo === "pj") return json({ erro: "Só dá para duplicar NPC ou monstro." }, 400);
        this.q("INSERT INTO fichas (nome, senha, visual, atributos, historia, personalidade, inventario, corpo, ataques, tipo, extra) VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
          nome || limpo(o.nome + " (cópia)", 30), o.visual, o.atributos, o.historia, o.personalidade, o.inventario, o.corpo, o.ataques, o.tipo, o.extra || 0);
        const novo = this.q("SELECT last_insert_rowid() AS id")[0].id;
        this.q("INSERT INTO imagens (ficha, dados) SELECT ?, dados FROM imagens WHERE ficha = ? ORDER BY id", novo, o.id);
        return json({ ok: true });
      }
      const tipo = TIPOS.includes(corpo.tipo) ? corpo.tipo : "pj";
      if (tipo !== "pj") {
        if (!nome) return json({ erro: "Dê um nome." }, 400);
        // NPC e monstro não têm senha: ninguém entra com eles
        this.q("INSERT INTO fichas (nome, senha, visual, atributos, tipo) VALUES (?, NULL, ?, ?, ?)", nome,
          tipo === "monstro" ? "[8,0,0,3,11,11,0,2,8,0,0]" : "[0,1,0,0,3,6,0,0,0,0,0]", "[0,0,0,0,0,0]", tipo);
        return json({ ok: true });
      }
      const senha = String(corpo.senha ?? "").slice(0, 60);
      if (!nome || senha.length < 4) return json({ erro: "Dê um nome e uma senha com 4 ou mais caracteres." }, 400);
      if (this.q("SELECT 1 FROM fichas WHERE senha = ?", senha).length || (await this.ehAdmin(senha)))
        return json({ erro: "Essa senha já está em uso." }, 400);
      this.q("INSERT INTO fichas (nome, senha, visual, atributos) VALUES (?, ?, ?, ?)", nome, senha, "[0,1,0,0,3,6,0,0,0,0,0]", "[0,0,0,0,0,0]");
      return json({ ok: true });
    }
    const id = Number(alvo);
    if (!adm && id !== Number(eu)) return json({ erro: "Sem permissão." }, 403);
    if (m === "PUT") {
      const f = this.q("SELECT * FROM fichas WHERE id = ?", id)[0];
      if (!f) return json({ erro: "Ficha não encontrada." }, 404);
      if (sub === "reabrir" || sub === "estado") {
        if (!adm) return json({ erro: "Sem permissão." }, 403);
        if (sub === "reabrir") this.q("UPDATE fichas SET pronta = 0 WHERE id = ?", id);
        else {
          const at = atrDe(f.atributos);
          const dano = Math.min(maxVida(at, f.extra || 0), Math.max(0, parseInt(corpo.dano, 10) || 0));
          const abalo = Math.min(maxSan(at), Math.max(0, parseInt(corpo.abalo, 10) || 0));
          this.q("UPDATE fichas SET dano = ?, abalo = ? WHERE id = ?", dano, abalo, id);
        }
        return json({ ok: true });
      }
      // ficha finalizada: o jogador não altera mais nada
      if (!adm && f.pronta) return json({ erro: "Ficha finalizada. Só o mestre pode reabrir." }, 403);
      const at = lista(corpo.atributos, NUM_ATR, 3);
      if (!adm) {
        const atual = atrDe(f.atributos).reduce((a, b) => a + b, 0);
        if (at.reduce((a, b) => a + b) > Math.max(PONTOS, atual)) return json({ erro: "Pontos demais." }, 400);
      }
      const historia = typeof corpo.historia === "string" ? corpo.historia.slice(0, 3000) : f.historia || "";
      const personalidade = typeof corpo.personalidade === "string" ? corpo.personalidade.slice(0, 1500) : f.personalidade || "";
      const inv = Array.isArray(corpo.inventario) ? JSON.stringify(inventario(corpo.inventario)) : f.inventario || "[]";
      const tam = corpo.corpo === undefined ? corpoDe(f) : Math.min(2, Math.max(0, parseInt(corpo.corpo, 10) || 0));
      const atq = Array.isArray(corpo.ataques) ? JSON.stringify(ataques(corpo.ataques)) : f.ataques;
      // vida extra: só o mestre muda (bom para monstros chefes)
      const extra = adm && corpo.extra !== undefined ? Math.min(EXTRA_MAX, Math.max(EXTRA_MIN, parseInt(corpo.extra, 10) || 0)) : f.extra || 0;
      // se os atributos mudaram, o dano/abalo nunca passa do novo máximo
      const dano = Math.min(f.dano || 0, maxVida(at, extra)), abalo = Math.min(f.abalo || 0, maxSan(at));
      this.q("UPDATE fichas SET visual = ?, atributos = ?, historia = ?, personalidade = ?, dano = ?, abalo = ?, pronta = ?, inventario = ?, corpo = ?, ataques = ?, extra = ? WHERE id = ?",
        JSON.stringify(lista(corpo.visual, 11, 15)), JSON.stringify(at), historia, personalidade, dano, abalo, sub === "finalizar" ? 1 : f.pronta || 0, inv, tam, atq, extra, id);
      return json({ ok: true });
    }
    if (m === "DELETE" && adm) {
      this.q("DELETE FROM fichas WHERE id = ?", id);
      this.q("DELETE FROM imagens WHERE ficha = ?", id);
      return json({ ok: true });
    }
    return json({ erro: "Não encontrado." }, 404);
  }
}

export default {
  fetch(req, env) {
    return env.SALA.get(env.SALA.idFromName("principal")).fetch(req);
  },
};
