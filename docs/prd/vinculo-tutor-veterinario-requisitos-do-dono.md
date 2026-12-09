# Vínculo pet–tutor e acesso do veterinário concedido pelo tutor: requisitos do dono

Status: **requisitos brutos, antes da especificação**. Registro das respostas do dono em 2026-12-09, sem interpretação. A especificação (Spec Pipeline: `@pm`, `@architect`, `@data-engineer`, revisão de segurança e LGPD) parte deste documento. Nada aqui foi implementado.

## Motivação (dono, 2026-12-09)

> o pet esta vinculado a um tutor... eles podem resolver mudar de veterinario ou de clinica, então eu prefiro que o vinculo seja sempre o pet com o tutor e a permissão de visualização edição e acompanhamento dos resultados pode mudar ao longo da vida tanto o veterinário como a clinica podem mudar então esse vinculo de permissão deve ser dado pelo tutor responsavel para o veterinario que vai acompanhar o paciente no futuro

## Respostas do dono (2026-12-09, texto literal)

1. o tutor deve ter acesso pelo portal e ele gerencia o compartilhamento de dados liberando ou retirando o acesso dos veterinarios. o unico que não perde nunca o acesso completo a todos os dados e pacientes é o administrador que sou eu.
2. se o tutor solicitar a retirada do acesso ele pode sim bloquear o veterinario pelo portal removendo o acesso que so voltaria após nova liberação por parte do tutor no portal.
3. o veterinario ao receber o acesso ele ve todo o historico e evolução do paciente enquanto tiver o acesso liberado para tal, ao ser bloqueado ele vai ter acesso ao historico até a data do bloqueio apenas e se ele receber novamente o acesso ele vai conseguir ver novamente todos os dados inclusive os do periodo em que ele estava bloqueado.
4. vamos fazer o vinculo apenas com o veterinario, sem vincular com clinica, o veterinario so ve os exames e registros dos pacientes que sao dele ou que o tutor permita o acesso dele para acompanhamento, logo o mesmo pet e tutor pode ter mais de um veterinario, um veterinario pode ter mais de um pet, mas a autorização para visualizar, editar, e monitorar as taxas sera dada pelo tutor do pet e confirmado por ele com segundo click declarando ciencia do que ele esta fazendo, e que o veterinario tera acesso aos dados e exames do pet tanto os anteriores como dali em diante., a retirada do vinculo e da visualização dos dados pode ser interrompida pelo tutor sim, bloqueando edição, visualização, e lançamento de exames dali pra frente seguindo a LGPD, nesses casos de bloqueio o veterinario continua tendo acesso apenas ao historico do periodo em que ele tinha acesso ao paciente.

## Regras que decorrem das respostas (a confirmar na especificação)

- R1. O vínculo fixo é pet–tutor. Não há vínculo de dados com clínica.
- R2. Acesso de veterinário a um pet: concedido pelo tutor no portal, com confirmação em segundo clique e declaração de ciência (dados anteriores e futuros).
- R3. Acesso concedido = ver todo o histórico, editar, lançar exames e acompanhar.
- R4. Bloqueio pelo tutor: a partir da data do bloqueio, o veterinário não vê, não edita e não lança. Continua vendo, só leitura, o histórico até a data do bloqueio.
- R5. Nova liberação devolve acesso a tudo, inclusive ao período bloqueado.
- R6. Um pet pode ter vários veterinários; um veterinário, vários pets.
- R7. O administrador (o dono) tem acesso completo e permanente a todos os dados.

## Em aberto (perguntas ao dono)

Ver a conversa de 2026-12-09; respostas entram aqui quando vierem.

## Impacto conhecido

- Substitui a invariante 2 de `.claude/CLAUDE.md` (tenancy por `clinic_id` + membership) por uma nova; isso exige decisão explícita do dono e atualização do `CLAUDE.md`.
- Banco: novo modelo de concessão (com histórico de concessões e bloqueios), RLS nova em todas as tabelas clínicas, migração dos dados atuais por migration nova (append-only).
- Portal do tutor: telas de conceder e bloquear, com registro do consentimento.
- LGPD: registro do consentimento, trilha de auditoria de concessões, bloqueios e acessos (inclusive do administrador).
