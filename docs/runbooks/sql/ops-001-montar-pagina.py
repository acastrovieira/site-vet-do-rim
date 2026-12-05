#!/usr/bin/env python3
"""Monta a página da janela (um botão de copiar por passo) a partir dos arquivos do repositório.

Uso: python3 docs/runbooks/sql/ops-001-montar-pagina.py <repo> <saida.html> <pasta-dos-blocos-gerados>
Nenhum SQL é redigitado aqui: tudo vem de arquivo, e o texto vai para a página como JSON.
"""
import json, pathlib, sys, html

repo = pathlib.Path(sys.argv[1]); out = pathlib.Path(sys.argv[2]); sqldir = pathlib.Path(sys.argv[3])


def between(text, start, end, include_start=False):
    lines = text.split('\n')
    i = next(n for n, l in enumerate(lines) if l.startswith(start))
    j = next(n for n, l in enumerate(lines) if n > i and l.startswith(end))
    body = lines[i if include_start else i + 1:j]
    return '\n'.join(body).strip('\n') + '\n'


def fenced_sql_after(md, marker):
    """Primeiro bloco ```sql depois do marcador, sem BEGIN/SET/ROLLBACK (só o SELECT)."""
    i = md.index(marker)
    a = md.index('```sql\n', i) + len('```sql\n')
    b = md.index('```', a)
    keep = [l for l in md[a:b].split('\n')
            if not l.startswith(('BEGIN', 'SET LOCAL', 'ROLLBACK'))]
    return '\n'.join(keep).strip('\n') + '\n'


v09 = (repo / 'web/scripts/staging-audit/sql/09-iter003-blindagem.sql').read_text(encoding='utf-8')
prod = (repo / 'docs/runbooks/iter-003-producao.sql').read_text(encoding='utf-8')
peso_md = (repo / 'docs/runbooks/lab-fix-001-aplicacao-producao.md').read_text(encoding='utf-8')

p5_all = prod[prod.index('-- P5 '):]
p5 = between(p5_all, 'SET LOCAL statement_timeout', 'ROLLBACK;')
assert p5.lstrip().startswith('SELECT') and p5.rstrip().endswith(';'), p5[:80]

SQL = {
    'iter003': (sqldir / 'ops-001-iter003-7-migrations.sql').read_text(encoding='utf-8'),
    'v09': between(v09, '-- >>> SELECIONE DAQUI', '-- <<< ATE AQUI'),
    'p5': p5,
    'lf01': fenced_sql_after(peso_md, '**LF-01'),
    'lf02': fenced_sql_after(peso_md, '**LF-02'),
    'peso': (sqldir / 'ops-001-peso-1-migration.sql').read_text(encoding='utf-8'),
    'url': '/auth/confirmar?token_hash=teste-runbook-0000&type=recovery\n',
    'log': 'distributed_rate_limit_unavailable\n',
}
for k in ('v09', 'lf01', 'lf02'):
    s = SQL[k].lstrip()
    assert s.startswith(('SELECT', 'WITH')) and SQL[k].rstrip().endswith(';'), (k, s[:60])
# blocos individuais (plano B, se o bloco único parar no meio)
parts = sorted(sqldir.glob('ops-001-iter003-m[1-7]-*.sql'))
for p in parts:
    SQL[p.stem.split('-')[3]] = p.read_text(encoding='utf-8')


def meta(key):
    t = SQL[key].rstrip('\n'); ls = t.split('\n')
    return len(ls), ls[-1].strip()


def copybtn(key, label='Copiar SQL'):
    n, last = meta(key)
    return ('<div class="copy"><button type="button" class="btn" data-copy="%s">%s</button>'
            '<span class="meta">%s %s. Última linha: <code>%s</code></span></div>'
            '<details class="raw" data-raw="%s"><summary>Ver o texto</summary>'
            '<textarea readonly rows="8" spellcheck="false" aria-label="Texto do passo"></textarea></details>'
            % (key, label, format(n, ',').replace(',', '.'), 'linha' if n == 1 else 'linhas',
               html.escape(last[-60:]), key))


def step(sid, num, kind, where, title, body, expect='', stop=''):
    kinds = {'le': 'Só lê', 'escreve': 'Escreve em produção', 'config': 'Configuração', 'conversa': 'Na conversa', 'olhar': 'Só olhar'}
    h = ['<li class="step k-%s" id="%s">' % (kind, sid),
         '<div class="num">%s</div><div class="card">' % num,
         '<div class="head"><h3>%s</h3><label class="done"><input type="checkbox" id="chk-%s" data-done="%s"> feito</label></div>' % (title, sid, sid),
         '<p class="tags"><span class="tag t-%s">%s</span><span class="where">%s</span></p>' % (kind, kinds[kind], where),
         body]
    if expect:
        h.append('<div class="expect"><b>Esperado</b>%s</div>' % expect)
    if stop:
        h.append('<p class="stop"><b>Se não bater:</b> %s</p>' % stop)
    h.append('</div></li>')
    return '\n'.join(h)


PARE = 'pare aqui e cole na conversa o que apareceu. Não repita o passo.'
ED = 'Supabase → SQL Editor → aba nova → colar → <b>Run</b>'

prep = [
    step('a1', 'A', 'config', 'Vercel → Settings → Environment Variables', 'Criar a variável <code>CRON_SECRET</code>',
         '<p>Nome: <code>CRON_SECRET</code>. Ambiente: só <b>Production</b>. Para o valor, clique no botão e cole direto no campo <i>Value</i> da Vercel.</p>'
         '<div class="copy"><button type="button" class="btn" data-secret="1">Gerar valor e copiar</button>'
         '<span class="meta">64 caracteres, criados no seu navegador; a página não guarda nem envia o valor. Cada clique gera um valor novo. Se o navegador bloquear a cópia, o valor aparece num campo aqui embaixo para você copiar à mão.</span></div>',
         '', ''),
    step('a2', 'B', 'config', 'Vercel → Settings → Environment Variables', 'Criar a variável <code>RATE_LIMIT_IP_PEPPER</code>',
         '<p>Nome: <code>RATE_LIMIT_IP_PEPPER</code>. Ambiente: <b>Production</b>. Clique no botão de novo (o valor tem que ser diferente do anterior) e cole na Vercel.</p>'
         '<div class="copy"><button type="button" class="btn" data-secret="1">Gerar valor e copiar</button>'
         '<span class="meta">Não cole esses valores na conversa nem em arquivo.</span></div>'
         '<p class="note">Não crie <code>CSP_REPORT_ONLY</code>.</p>', '', ''),
    step('a3', 'C', 'config', 'Vercel → Deployments', 'Publicar de novo (<i>Redeploy</i>)',
         '<p>No deploy marcado como <i>Production</i> (<code>dd392a3</code>): menu <b>⋯</b> → <b>Redeploy</b>. Espere ficar <i>Ready</i>. Variável nova só vale depois disso.</p>', '', ''),
    step('a4', 'D', 'olhar', 'Navegador e Vercel → Logs', 'Testar o segredo novo',
         '<p>1. Abra o site e troque o final do endereço por este caminho. Na página que abrir, clique no botão <b>uma vez</b>.</p>'
         + copybtn('url', 'Copiar o caminho') +
         '<p>2. Na Vercel, abra <i>Logs</i> do deploy <i>Production</i> e procure por:</p>' + copybtn('log', 'Copiar o termo de busca'),
         '<ul><li>Página: <q>Acesso temporariamente indisponível</q> (é o certo antes da janela).</li>'
         '<li>No log, campo <code>code</code> = <code>RATE_LIMIT_UNAVAILABLE</code>.</li></ul>',
         'se o <code>code</code> for <code>RATE_LIMIT_PEPPER_MISSING</code>, a variável B não entrou: confira o nome e refaça o passo C.'),
    step('a5', 'E', 'olhar', 'Supabase → Edge Functions → Secrets', 'Conferir três nomes',
         '<p>Só olhe a lista de nomes (não abra nem copie valores).</p>',
         '<ul><li><code>SUPABASE_URL</code></li><li><code>SUPABASE_ANON_KEY</code></li><li><code>SUPABASE_SERVICE_ROLE_KEY</code></li></ul>',
         'diga na conversa qual nome falta.'),
]

planb = ''
if parts:
    items = []
    for i in range(1, 8):
        k = 'm%d' % i
        items.append('<li><span class="pb">Migration %d de 7</span>%s</li>' % (i, copybtn(k, 'Copiar a %d' % i)))
    planb = ('<details class="planb"><summary>Só se o painel recusar o bloco por tamanho: as 7 em pedaços</summary>'
             '<p>Cole e rode um por vez, do 1 ao 7. Cada um mostra quantas já foram aplicadas e recusa rodar fora de ordem.</p>'
             '<ol class="pblist">%s</ol></details>' % ''.join(items))

janela = [
    step('j1', '1', 'conversa', 'Supabase → SQL Editor', 'Tornar a sua conta administradora da clínica',
         '<p>O SQL deste passo vai <b>na conversa</b>, porque leva os dois identificadores que você confirmou (eles não entram em página nem em arquivo). Peça: <q>manda o passo 1</q>.</p>',
         '<p>Uma linha: <code>ativas_sem_admin = 0</code></p>', PARE),
    step('j2', '2', 'escreve', ED, 'Aplicar as 7 migrations',
         '<p>Um bloco só, com as 7 na ordem certa. O texto parece embaralhado de propósito: assim ele não se altera ao copiar e colar. Se uma migration falhar, ela é desfeita inteira e as seguintes não rodam.</p>'
         + copybtn('iter003', 'Copiar as 7 migrations') +
         '<p class="note">Se o painel pedir confirmação antes de rodar, confirme. Se der erro: cole o erro na conversa. Depois de resolvida a causa, é só colar <b>o mesmo bloco</b> de novo, que ele continua de onde parou.</p>' + planb,
         '<table><tr><th>iter003_aplicadas</th><th>ultima_migration</th></tr><tr><td>7</td><td>20261202120600</td></tr></table>', PARE),
    step('j3', '3', 'le', ED + ' (ou a aba <q>09</q> que você salvou)', 'Rodar o verificador de novo',
         copybtn('v09'),
         '<table><tr><th>check_id</th><th>resultado</th></tr>'
         '<tr><td>I3-01 a I3-04</td><td>status OK (I3-03 agora: 0 de 1 ativas)</td></tr><tr><td>I3-06</td><td>7 de 7</td></tr><tr><td>I3-07</td><td>nenhum</td></tr>'
         '<tr><td>I3-08</td><td>2</td></tr><tr><td>I3-09</td><td>20</td></tr><tr><td>I3-10</td><td>5</td></tr><tr><td>I3-10b</td><td>2</td></tr></table>'
         '<p class="note">I3-13 (bucket <code>assets</code>) continua em FALHA, como antes: fica para depois da janela.</p>', PARE),
    step('j4', '4', 'le', ED, 'Pós-checagem',
         copybtn('p5'),
         '<table><tr><th>Coluna</th><th>valor</th></tr><tr><td>storage_drift</td><td>0</td></tr><tr><td>ativas_sem_admin</td><td>0</td></tr>'
         '<tr><td>as quatro colunas de verdadeiro/falso</td><td>false</td></tr><tr><td>janelas_rate_limit_anonimo</td><td>qualquer número</td></tr></table>', PARE),
    step('j5', '5', 'olhar', 'O site, com a sua conta', 'Conferir o app',
         '<ol><li>Abra <code>/lab</code>: a lista de pacientes aparece.</li>'
         '<li>Repita o teste do passo D (mesmo caminho, um clique).</li>'
         '<li>Opcional, grava de verdade: cadastrar tutor e paciente com nome <q>TESTE RUNBOOK</q>, editar o paciente e marcar como inativo. Você decide.</li></ol>'
         + copybtn('url', 'Copiar o caminho'),
         '<p>No item 2 a página agora é a de <b>link inválido ou expirado</b>, não a de indisponível.</p>',
         'se der <q>function not found</q> ao salvar, ou a página de indisponível continuar, ' + PARE),
    step('j6', '6', 'le', ED, 'Peso: fotografar o antes',
         copybtn('lf01') + '<p><b>Cole a saída na conversa</b> (só tem contagens, tipo e soma). Ela é comparada no passo 9.</p>',
         '<table><tr><th>Coluna</th><th>valor</th></tr><tr><td>ultima_migration</td><td>20261202120600</td></tr><tr><td>lab_fix_001_ja_aplicada</td><td>0</td></tr><tr><td>tipo_atual</td><td>numeric(5,2)</td></tr></table>', PARE),
    step('j7', '7', 'le', ED, 'Peso: o que depende da coluna',
         copybtn('lf02'), '<p><b>Nenhuma linha</b> (<q>Success. No rows returned</q>).</p>', 'apareceu qualquer linha: ' + PARE),
    step('j8', '8', 'escreve', ED, 'Peso: aplicar a migration',
         '<p>Depois dela o peso aceita três casas (4,125 kg deixa de virar 4,13).</p>' + copybtn('peso', 'Copiar a migration do peso'),
         '<table><tr><th>ultima_migration</th><th>precisao</th><th>casas</th></tr><tr><td>20261204120000</td><td>6</td><td>3</td></tr></table>', PARE),
    step('j9', '9', 'le', ED, 'Peso: fotografar o depois',
         '<p>O mesmo SQL do passo 6.</p>' + copybtn('lf01') + '<p><b>Cole a saída na conversa.</b></p>',
         '<p><code>tipo_atual = numeric(6,3)</code>, <code>lab_fix_001_ja_aplicada = 1</code>; contagens, soma e permissões iguais às do passo 6.</p>', PARE),
]

depois = [
    step('d1', '10', 'conversa', 'Vercel → Cron Jobs', 'Destravar o laudo preso',
         '<p>Com o <code>CRON_SECRET</code> criado, o robô de recuperação passa a rodar sozinho todo dia. Para não esperar, dá para clicar em <i>Run</i>. Ele <b>escreve</b> (libera o laudo preso para reenvio), então combinamos na conversa antes.</p>', '', ''),
    step('d2', '11', 'conversa', 'Supabase → Edge Functions', 'Atualizar a função que lê laudos',
         '<p>Não faz parte desta noite. A função publicada hoje continua funcionando com o banco novo. O caminho de publicação sem terminal ainda vai ser combinado na conversa.</p>', '', ''),
]

TEMPLATE = (pathlib.Path(__file__).parent / 'ops-001-pagina-modelo.html').read_text(encoding='utf-8')
data = json.dumps(SQL, ensure_ascii=False).replace('</', '<\\/')
page = (TEMPLATE.replace('<!--PREP-->', '\n'.join(prep))
        .replace('<!--JANELA-->', '\n'.join(janela))
        .replace('<!--DEPOIS-->', '\n'.join(depois))
        .replace('/*DATA*/', data))
out.write_text(page, encoding='utf-8')
(out.parent / 'dados.json').write_text(json.dumps(SQL, ensure_ascii=False), encoding='utf-8')
# prova de fidelidade: o que a página carrega é igual, byte a byte, aos arquivos
back = json.loads(page[page.index('id="dados">') + len('id="dados">'):page.index('</script>', page.index('id="dados">'))].replace('<\\/', '</'))
assert back == SQL
print('ok', len(page), 'bytes;', {k: meta(k)[0] for k in SQL})
