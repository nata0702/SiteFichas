import { DurableObject } from "cloudflare:workers";

// Hash da senha do admin. Se existir o secret ADMIN_SENHA na Cloudflare, ele vale no lugar.
const HASH_ADMIN = "41fbab44c6fe1dfad51d7114af870646ba9298233ca0d8f427ca3a9e69ecb893";
const PONTOS = 5; // pontos que o jogador distribui (cada um sobe um dado)

const enc = new TextEncoder();
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
const json = (o, status = 200) => Response.json(o, { status, headers: { "cache-control": "no-store" } });
const limpo = (v, max) => String(v ?? "").trim().slice(0, max);
const lista = (v, n, max) => Array.from({ length: n }, (_, i) => Math.min(max, Math.max(0, parseInt(v?.[i], 10) || 0)));

export class Sala extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.q("CREATE TABLE IF NOT EXISTS fichas (id INTEGER PRIMARY KEY AUTOINCREMENT, nome TEXT, senha TEXT UNIQUE, visual TEXT, atributos TEXT)");
    this.q("CREATE TABLE IF NOT EXISTS segredo (v TEXT)");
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
    const atributos = JSON.parse(f.atributos);
    // se o mestre subiu os dados além do padrão, o jogador mantém esse total
    const pontos = Math.max(PONTOS, atributos.reduce((a, b) => a + b, 0));
    return { id: f.id, nome: f.nome, visual: JSON.parse(f.visual), atributos, pontos, ...(adm && { senha: f.senha }) };
  }

  async fetch(req) {
    const [, , rota, alvo] = new URL(req.url).pathname.split("/");
    const m = req.method;
    const corpo = m === "POST" || m === "PUT" ? (await req.json().catch(() => null)) || {} : {};

    if (rota === "entrar" && m === "POST") {
      const ip = req.headers.get("CF-Connecting-IP") || "local";
      this.q("DELETE FROM erros WHERE t < ?", Date.now() - 600000);
      if (this.q("SELECT 1 FROM erros WHERE ip = ?", ip).length >= 15) return json({ erro: "Muitas tentativas. Espere 10 minutos." }, 429);
      const senha = String(corpo.senha ?? "").slice(0, 60);
      let id = this.q("SELECT id FROM fichas WHERE senha = ?", senha)[0]?.id;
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
    if (rota !== "fichas") return json({ erro: "Não encontrado." }, 404);

    if (m === "GET") {
      const f = adm ? this.q("SELECT * FROM fichas ORDER BY id") : this.q("SELECT * FROM fichas WHERE id = ?", Number(eu));
      if (!adm && !f.length) return json({ erro: "Essa ficha foi apagada." }, 401);
      return json({ adm, pontos: PONTOS, fichas: f.map((x) => this.saida(x, adm)) });
    }
    if (m === "POST" && adm) {
      const nome = limpo(corpo.nome, 30), senha = String(corpo.senha ?? "").slice(0, 60);
      if (!nome || senha.length < 4) return json({ erro: "Dê um nome e uma senha com 4 ou mais caracteres." }, 400);
      if (this.q("SELECT 1 FROM fichas WHERE senha = ?", senha).length || (await this.ehAdmin(senha)))
        return json({ erro: "Essa senha já está em uso." }, 400);
      this.q("INSERT INTO fichas (nome, senha, visual, atributos) VALUES (?, ?, ?, ?)", nome, senha, "[0,1,0,0,3,6,0,0,0,0,0]", "[0,0,0,0,0]");
      return json({ ok: true });
    }
    const id = Number(alvo);
    if (!adm && id !== Number(eu)) return json({ erro: "Sem permissão." }, 403);
    if (m === "PUT") {
      const at = lista(corpo.atributos, 5, 3);
      if (!adm) {
        const atual = JSON.parse(this.q("SELECT atributos FROM fichas WHERE id = ?", id)[0]?.atributos || "[]").reduce((a, b) => a + b, 0);
        if (at.reduce((a, b) => a + b) > Math.max(PONTOS, atual)) return json({ erro: "Pontos demais." }, 400);
      }
      this.q("UPDATE fichas SET visual = ?, atributos = ? WHERE id = ?", JSON.stringify(lista(corpo.visual, 11, 15)), JSON.stringify(at), id);
      return json({ ok: true });
    }
    if (m === "DELETE" && adm) {
      this.q("DELETE FROM fichas WHERE id = ?", id);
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
