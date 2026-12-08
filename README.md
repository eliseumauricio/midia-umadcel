# MÍDIA UMADCEL — atualização integrada em validação

Aplicação React + Vite + Supabase para gestão do departamento Projeção.

## Configuração
1. Instale Node.js LTS.
2. Na pasta do projeto, execute `npm install`.
3. Copie `.env.example` para `.env.local` e preencha a URL e a chave publicável do projeto Supabase.
4. Execute `npm run dev` e abra o endereço indicado pelo Vite.

## Recursos desta entrega
- Calendário mensal conectado à tabela `schedules`, com navegação entre meses.
- Visualização em calendário e lista.
- Geração de prévia para quintas, sábados e domingos, com horários configurados (domingo 19h; quinta/sábado 19h30).
- Distribuição que considera os plantões anteriores e evita repetir a pessoa em sequência quando há outras opções elegíveis.
- Consulta das indisponibilidades do departamento antes da geração; a prévia é bloqueada se essa consulta falhar.
- Cadastro e remoção das próprias indisponibilidades na tabela `availability`.
- Criação em lote protegida contra datas já ocupadas e contra duplicidade pelo índice único do banco.
- Alteração manual de responsável por administradores globais.
- Interface de criação e alteração oculta para membros comuns; o RLS do Supabase continua sendo a proteção definitiva.
- Registro automático de criação e mudança de responsável em `schedule_history`, por gatilhos instalados no Supabase.

## Banco de dados
A migração `supabase/migrations/20261207_schedule_history_trigger.sql` instala os gatilhos e índices. Ela já foi executada no projeto Supabase pelo administrador e o teste transacional de criação/alteração foi concluído com `ROLLBACK`, sem deixar dados de teste.

A tabela `schedule_history` tem RLS ativado. A política de leitura limita o histórico aos administradores globais; a permissão SQL `SELECT` foi concedida ao papel `authenticated`, sem conceder INSERT, UPDATE ou DELETE diretamente. A gravação é feita pelo gatilho `SECURITY DEFINER`.

## Regras e limitações
- A geração só está disponível para `super_admin` e `admin`, coerente com as políticas RLS atuais de `schedules` e `availability`.
- A consulta de indisponibilidades de todos os membros depende da política RLS de administrador global já existente.
- A distribuição considera o histórico de escalas anteriores ao mês escolhido e prioriza quem tem menos plantões acumulados; em caso de empate, prioriza quem ficou mais tempo sem ser escalado.
- A geração não sobrescreve mês que já possua plantões.
- A interface ainda contém áreas demonstrativas para Início, Trocas e Relatórios. O fluxo completo de trocas, notificações e relatórios reais não faz parte desta entrega.
- A consulta offline da última escala sincronizada ainda não está implementada.

## Build
Execute `npm run build` para gerar e validar a versão de produção.

## Atualização 0.8 — Tela de histórico

Esta atualização adiciona a opção **Histórico** ao menu dos administradores. A tela consulta os eventos gravados automaticamente em `schedule_history`, mostrando data do plantão, tipo de evento, responsável anterior/novo, autor e data/hora do registro.

### Configuração Supabase

No SQL Editor, execute o arquivo `supabase/migrations/20261207_history_read_policy.sql`. Ele concede leitura à role autenticada e recria a política para que somente administradores globais consultem o histórico. O histórico permanece sem permissões de edição ou exclusão para usuários.

Depois substitua os arquivos do projeto pela atualização, preserve seu `.env.local`, execute `npm install` e `npm run dev`.

Observação: esta tela mostra os eventos de criação e alteração de responsável que já foram registrados pelo gatilho `record_schedule_history`. Eventos antigos anteriores à instalação do gatilho não são reconstruídos.


## v0.9 — Trocas reais de plantão

A aba Trocas foi conectada às RPCs `create_swap_request` e `respond_to_swap_request`. O membro seleciona um plantão futuro que esteja atribuído a ele, escolhe um integrante aprovado, envia o convite e acompanha solicitações enviadas/recebidas. O destinatário pode aceitar ou recusar; no aceite, a escala é atualizada e o gatilho de histórico registra a mudança.

Antes de testar o aceite, execute no Supabase SQL Editor o arquivo `supabase/migrations/20261207_swap_availability_guard.sql`. Ele atualiza a função de resposta para impedir o aceite quando o destinatário declarou indisponibilidade nessa data. Preserve o `.env.local` da instalação anterior.
