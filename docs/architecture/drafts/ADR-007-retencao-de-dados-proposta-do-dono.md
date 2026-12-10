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

## Respostas do dono (2026-12-10)

- **Pergunta 1 (implantes):** regra para o futuro, no prontuário de acompanhamento de bypass ureteral. Nada a implementar hoje; entra como requisito quando esse prontuário existir.
- **Pergunta 2 ("último atendimento"):** conta a **última edição do paciente**. Óbito: não respondido.
- **Pergunta 3 (conta inativa):** medida pelo **último login**; vale para veterinário e tutor. Aos 24 meses a conta é **bloqueada** (não eliminada). E-mails de aviso 30 dias, 7 dias e 1 dia antes; no dia do bloqueio, e-mail informando o bloqueio e como retomar o acesso, se o usuário quiser.

Notas do orquestrador sobre as respostas:

- Os quatro e-mails por conta dependem de envio transacional pelo app; hoje só existem os e-mails do Supabase Auth, com limite baixo até o SMTP próprio (D9, E-07). O desenho da E-02 deve tratar isso como dependência.
- "Como retomar" pede um fluxo de reativação que não existe hoje (não verificado no código); o `@pm` define no desenho.
- Com "última edição do paciente" como marco, qualquer edição do cadastro reinicia os 10 anos. Laudo novo sem edição do paciente reinicia ou não: confirmar com o dono no desenho.
- Seguem abertas as perguntas 4 a 8 e a pergunta sobre a E-05.
- **E-mails de aviso (D9, 2026-12-10):** o dono pretende usar a conta Gmail institucional do Vet do Rim, por SMTP, como remetente de todos os e-mails do sistema (avisos, acompanhamentos). Ressalvas do orquestrador, a decidir com o `@devops` antes de configurar: remetente `@gmail.com` não permite SPF/DKIM/DMARC do domínio próprio (a D9 do runbook ITER-003 §8.3 pede isso); o Gmail tem limite diário de envio (valor não conferido); a senha de app nunca entra na conversa nem no repositório.
