# ADR-007 (rascunho) — Retenção de dados: proposta do dono

**Estado:** Proposta do dono, recebida em 2026-12-10. **Não aprovada para implementação:** o próprio dono condiciona à validação jurídica. Atende à decisão #4 do [STATUS](../../STATUS.md) e à linha E-01 do [plano](../../plano-conclusao-2026-12.md). A linha E-01 cita "ADR-003", número já usado por outro assunto; este rascunho usa o próximo livre.

## Texto do dono (literal)

- Prontuários e laudos: 10 anos após último atendimento.
- Implantes: acompanhamento ativo + 10 anos após encerramento, mediante justificativa legal.
- Contas inativas: 24 meses.
- Cadastros sem atendimento: 12 meses.
- Backups: 90 dias.
- Destinação: eliminar dados pessoais e preservar estatísticas efetivamente anonimizadas.
- Legal hold obrigatório. Revisão humana antes de descarte clínico. Proibir exclusão em cascata de prontuários. Validar juridicamente antes da implementação.

## Perguntas abertas (do orquestrador, a responder antes do desenho)

1. **Implantes:** o sistema não tem hoje nenhum dado de implante (busca por "implante" em `web/src` e `supabase/migrations` sem resultado). A regra vale para uma função futura ou há um dado atual que o dono chama assim?
2. **"Último atendimento":** qual evento conta no sistema (último laudo concluído, último exame lançado, última edição do paciente)? Paciente com óbito registrado segue a mesma contagem?
3. **Conta inativa:** inatividade medida pelo último login? Vale para veterinário e para tutor? O que acontece aos 24 meses (bloquear, eliminar a conta), dado que os prontuários da clínica ficam 10 anos?
4. **Cadastro sem atendimento:** tutor ou paciente sem nenhum laudo ou exame em 12 meses desde o cadastro?
5. **Backups de 90 dias:** um dado eliminado continua nos backups por até 90 dias. Aceito? (O backup lógico da OPS-002/E-06 ainda não tem restauração real testada.)
6. **Legal hold:** quem liga e desliga, e onde fica registrado.
7. **Revisão humana antes do descarte clínico:** quem revisa (administrador da clínica, o dono) e por qual tela ou relatório.
8. **Validação jurídica:** quem valida (advogado do dono). O `legal-chief` pode preparar o levantamento de requisitos, mas não substitui a validação.

## Efeito no plano

- E-02 (retenção e purge auditado), E-03 (eliminação e anonimização; "proibir cascata" coincide com a revisão das FKs `RESTRICT`) e E-04 podem ser **desenhadas** com estes prazos como parâmetros; **nenhum purge é implementado ou executado** antes da validação jurídica e da aprovação deste ADR.
- Nada aqui autoriza escrita em produção.
