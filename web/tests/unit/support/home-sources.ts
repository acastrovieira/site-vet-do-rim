// ITER-006 (AC10, AC12): leitura única do conjunto de fontes da home para os
// testes fora de `guardrails/` (os guardrails só podem importar `node:*` e
// `typescript` e repetem esta mesma regra inline). A definição do conjunto
// vive em `home-sources.json`: `page` + todo `.ts`/`.tsx` de `dir`, recursivo,
// em ordem; falha se o conjunto tiver menos de `minFiles` arquivos (pasta
// renomeada ou vazia não pode deixar uma asserção negativa verde e cega).
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'

interface HomeSourcesManifest {
  page: string
  dir: string
  minFiles: number
}

export interface HomeSource {
  path: string
  source: string
}

export function readHomeSources(webRoot: string): HomeSource[] {
  const manifest = JSON.parse(
    readFileSync(resolve(import.meta.dirname, 'home-sources.json'), 'utf8'),
  ) as HomeSourcesManifest
  const files: string[] = []
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name)
      if (entry.isDirectory()) walk(full)
      else if (/\.tsx?$/.test(entry.name)) files.push(full)
    }
  }
  walk(resolve(webRoot, manifest.dir))
  const paths = [resolve(webRoot, manifest.page), ...files.sort()]
  if (paths.length < manifest.minFiles) {
    throw new Error(`conjunto da home com ${paths.length} arquivos (mínimo ${manifest.minFiles})`)
  }
  return paths.map((path) => ({ path: relative(webRoot, path), source: readFileSync(path, 'utf8') }))
}
