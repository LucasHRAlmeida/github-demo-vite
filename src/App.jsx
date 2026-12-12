import { useEffect, useMemo, useState } from 'react'

const TTL = 10 * 60 * 1000

async function cached(url) {
  const key = 'gh:' + url
  try {
    const hit = JSON.parse(sessionStorage.getItem(key))
    if (hit && Date.now() - hit.t < TTL) return hit.d
  } catch {}
  const res = await fetch(url, { headers: { Accept: 'application/vnd.github+json' } })
  if (!res.ok) {
    const left = res.headers.get('x-ratelimit-remaining')
    throw new Error(res.status === 404 ? 'Usuário não encontrado.' : res.status === 403 && left === '0' ? 'Limite da API pública do GitHub atingido. Tente mais tarde.' : 'Erro ' + res.status)
  }
  const d = await res.json()
  sessionStorage.setItem(key, JSON.stringify({ t: Date.now(), d }))
  return d
}

export default function App() {
  const [login, setLogin] = useState('LucasHRAlmeida')
  const [input, setInput] = useState('LucasHRAlmeida')
  const [user, setUser] = useState(null)
  const [repos, setRepos] = useState([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let off = false
    setLoading(true)
    setError('')
    Promise.all([
      cached('https://api.github.com/users/' + encodeURIComponent(login)),
      cached('https://api.github.com/users/' + encodeURIComponent(login) + '/repos?per_page=100&sort=updated'),
    ])
      .then(([u, r]) => { if (!off) { setUser(u); setRepos(r) } })
      .catch((e) => { if (!off) { setError(e.message); setUser(null); setRepos([]) } })
      .finally(() => { if (!off) setLoading(false) })
    return () => { off = true }
  }, [login])

  const langs = useMemo(() => {
    const m = {}
    repos.forEach((r) => { if (r.language) m[r.language] = (m[r.language] || 0) + 1 })
    return Object.entries(m).sort((a, b) => b[1] - a[1])
  }, [repos])
  const total = langs.reduce((s, [, n]) => s + n, 0)
  const top = useMemo(() => [...repos].sort((a, b) => b.stargazers_count - a.stargazers_count || new Date(b.pushed_at) - new Date(a.pushed_at)).slice(0, 8), [repos])

  return (
    <main>
      <h1>Demo GitHub · React + Vite</h1>
      <form onSubmit={(e) => { e.preventDefault(); if (input.trim()) setLogin(input.trim()) }}>
        <input value={input} onChange={(e) => setInput(e.target.value)} aria-label="Usuário do GitHub" />
        <button type="submit">Buscar</button>
      </form>
      {loading && <p>Carregando…</p>}
      {error && <p className="err">{error}</p>}
      {user && (
        <>
          <section className="card profile">
            <img src={user.avatar_url} alt="" width="72" height="72" />
            <div>
              <h2>{user.name || user.login}</h2>
              <p>{user.bio}</p>
              <p className="muted">{user.public_repos} repositórios públicos · {user.followers} seguidores · desde {new Date(user.created_at).getFullYear()}</p>
              <a href={user.html_url} target="_blank" rel="noreferrer">Ver no GitHub</a>
            </div>
          </section>
          <section className="card">
            <h3>Linguagens (por nº de repositórios públicos)</h3>
            {langs.length === 0 && <p className="muted">Sem linguagem detectada.</p>}
            {langs.map(([l, n]) => (
              <div key={l} className="row">
                <span>{l}</span>
                <div className="bar"><i style={{ width: (n / total) * 100 + '%' }} /></div>
                <span>{n}</span>
              </div>
            ))}
          </section>
          <section className="card">
            <h3>Repositórios em destaque</h3>
            <ul>
              {top.map((r) => (
                <li key={r.id}>
                  <a href={r.html_url} target="_blank" rel="noreferrer">{r.name}</a>
                  <span className="muted"> · {r.language || '—'} · ★ {r.stargazers_count} · push {new Date(r.pushed_at).toLocaleDateString('pt-BR')}</span>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
      <footer className="muted">Dados da API pública do GitHub, sem autenticação, com cache de 10 min na sessão.</footer>
    </main>
  )
}
